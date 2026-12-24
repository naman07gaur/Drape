-- DRAPE initial schema: profiles, preferences, media, wardrobe, outfits, feedback.
-- Ownership model: every user-owned row carries user_id; RLS restricts it to auth.uid().
-- Cross-table relations use composite (id, user_id) foreign keys so both sides of a
-- relation must share an owner even if application code has a bug.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Tag/slug arrays: lowercase snake_case tokens only, bounded length.
create or replace function public.is_valid_tag_array(tags text[], max_items int)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(tags), 0) <= max_items
     and not exists (select 1 from unnest(tags) t where t !~ '^[a-z][a-z0-9_]{0,39}$');
$$;

-- ---------------------------------------------------------------------------
-- profiles / user_preferences
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  city text check (char_length(city) <= 80),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  preferred_styles text[] not null default '{}' check (public.is_valid_tag_array(preferred_styles, 20)),
  preferred_colors text[] not null default '{}' check (public.is_valid_tag_array(preferred_colors, 30)),
  common_occasions text[] not null default '{}' check (public.is_valid_tag_array(common_occasions, 20)),
  temperature_preference text check (temperature_preference in ('runs_cold', 'neutral', 'runs_warm')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- Create profile + preferences rows for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- media_assets
-- ---------------------------------------------------------------------------
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  storage_bucket text not null default 'wardrobe',
  storage_path text not null,
  thumb_path text,
  asset_type text not null check (asset_type in ('wardrobe', 'avatar_reference', 'try_on_result')),
  mime_type text check (mime_type in ('image/webp', 'image/jpeg', 'image/png')),
  size_bytes integer check (size_bytes >= 0),
  width integer check (width > 0),
  height integer check (height > 0),
  processing_status text not null default 'pending'
    check (processing_status in ('pending', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  unique (storage_bucket, storage_path),
  -- Paths must live under the owner's folder.
  check (storage_path like user_id::text || '/%'),
  check (thumb_path is null or thumb_path like user_id::text || '/%')
);

create index media_assets_user_created_idx on public.media_assets (user_id, created_at desc);
create index media_assets_deleted_idx on public.media_assets (deleted_at) where deleted_at is not null;

-- ---------------------------------------------------------------------------
-- wardrobe_items
-- ---------------------------------------------------------------------------
create table public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  category text not null check (category ~ '^[a-z][a-z0-9_]{0,39}$'),
  subcategory text check (subcategory ~ '^[a-z][a-z0-9_]{0,39}$'),
  primary_image_asset_id uuid,
  colors text[] not null default '{}' check (public.is_valid_tag_array(colors, 4)),
  pattern text check (pattern ~ '^[a-z][a-z0-9_]{0,39}$'),
  material text check (char_length(material) <= 80),
  brand text check (char_length(brand) <= 80),
  seasons text[] not null default '{}' check (public.is_valid_tag_array(seasons, 6)),
  occasions text[] not null default '{}' check (public.is_valid_tag_array(occasions, 12)),
  style_tags text[] not null default '{}' check (public.is_valid_tag_array(style_tags, 12)),
  purchase_price numeric(12, 2) check (purchase_price >= 0),
  currency char(3) check (currency ~ '^[A-Z]{3}$'),
  notes text check (char_length(notes) <= 2000),
  is_favorite boolean not null default false,
  status text not null default 'active' check (status in ('active', 'archived')),
  is_demo boolean not null default false,
  search_text text generated always as (lower(name || ' ' || coalesce(notes, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- Image must belong to the same user (composite FK).
  foreign key (primary_image_asset_id, user_id) references public.media_assets (id, user_id)
);

create unique index wardrobe_items_image_unique on public.wardrobe_items (primary_image_asset_id)
  where primary_image_asset_id is not null;
create index wardrobe_items_user_status_created_idx on public.wardrobe_items (user_id, status, created_at desc);
create index wardrobe_items_user_category_idx on public.wardrobe_items (user_id, category);
create index wardrobe_items_colors_idx on public.wardrobe_items using gin (colors);
create index wardrobe_items_seasons_idx on public.wardrobe_items using gin (seasons);
create index wardrobe_items_occasions_idx on public.wardrobe_items using gin (occasions);
create index wardrobe_items_styles_idx on public.wardrobe_items using gin (style_tags);
create index wardrobe_items_search_idx on public.wardrobe_items using gin (search_text extensions.gin_trgm_ops);

create trigger wardrobe_items_updated_at before update on public.wardrobe_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- outfits / outfit_items
-- ---------------------------------------------------------------------------
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  occasion text check (occasion ~ '^[a-z][a-z0-9_]{0,39}$'),
  style text check (style ~ '^[a-z][a-z0-9_]{0,39}$'),
  season text check (season ~ '^[a-z][a-z0-9_]{0,39}$'),
  notes text check (char_length(notes) <= 2000),
  is_favorite boolean not null default false,
  status text not null default 'saved' check (status in ('saved', 'planned', 'worn', 'archived')),
  source text not null default 'manual' check (source in ('manual', 'suggestion')),
  recommendation_key text check (char_length(recommendation_key) <= 400),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

-- Saving the same suggestion twice is idempotent.
create unique index outfits_user_reco_key_unique on public.outfits (user_id, recommendation_key)
  where recommendation_key is not null;
create index outfits_user_created_idx on public.outfits (user_id, created_at desc);

create trigger outfits_updated_at before update on public.outfits
  for each row execute function public.set_updated_at();

create table public.outfit_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid not null,
  -- NULL means the wardrobe item was deleted; the slot is kept so the outfit can
  -- show a "removed item" state instead of silently changing.
  wardrobe_item_id uuid,
  slot text not null check (slot in ('top', 'bottom', 'one_piece', 'outerwear', 'footwear', 'accessory')),
  position smallint not null default 0 check (position between 0 and 20),
  created_at timestamptz not null default now(),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade,
  foreign key (wardrobe_item_id, user_id) references public.wardrobe_items (id, user_id)
    on delete set null (wardrobe_item_id),
  unique (outfit_id, wardrobe_item_id)
);

create index outfit_items_outfit_idx on public.outfit_items (outfit_id, position);
create index outfit_items_wardrobe_item_idx on public.outfit_items (wardrobe_item_id);

-- ---------------------------------------------------------------------------
-- recommendation_feedback
-- ---------------------------------------------------------------------------
create table public.recommendation_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recommendation_key text not null check (char_length(recommendation_key) between 1 and 400),
  item_ids uuid[] not null check (cardinality(item_ids) between 1 and 8),
  action text not null check (action in ('saved', 'liked', 'disliked', 'dismissed')),
  reason_code text check (reason_code ~ '^[a-z][a-z0-9_]{0,39}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, recommendation_key)
);

create trigger recommendation_feedback_updated_at before update on public.recommendation_feedback
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.media_assets enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.recommendation_feedback enable row level security;

-- Anonymous visitors never touch user data.
revoke all on public.profiles, public.user_preferences, public.media_assets, public.wardrobe_items,
  public.outfits, public.outfit_items, public.recommendation_feedback from anon;

create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy prefs_select_own on public.user_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy prefs_update_own on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['media_assets', 'wardrobe_items', 'outfits', 'outfit_items', 'recommendation_feedback']
  loop
    execute format('create policy %1$s_select_own on public.%1$s for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_insert_own on public.%1$s for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_update_own on public.%1$s for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_delete_own on public.%1$s for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private wardrobe bucket, objects scoped to {auth.uid()}/...
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy wardrobe_objects_select_own on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy wardrobe_objects_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy wardrobe_objects_update_own on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy wardrobe_objects_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = (select auth.uid())::text);
