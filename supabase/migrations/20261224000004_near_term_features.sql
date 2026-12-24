-- Near-term features (spec §5): outfit calendar and wear history, weather location,
-- AI-assist consent, and the private avatar profile. Same ownership model as 0001:
-- user_id on every row, RLS to auth.uid(), composite (id, user_id) foreign keys.

-- ---------------------------------------------------------------------------
-- Outfit calendar / wear history (spec §8.11)
-- An entry links one of the user's outfits to a date. Nothing is ever marked
-- "worn" automatically; the user sets the status.
-- ---------------------------------------------------------------------------
create table public.outfit_calendar_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid not null,
  entry_date date not null check (entry_date between date '2000-01-01' and date '2100-12-31'),
  occasion text check (occasion ~ '^[a-z][a-z0-9_]{0,39}$'),
  status text not null default 'planned' check (status in ('planned', 'worn', 'skipped')),
  notes text check (char_length(notes) <= 500),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- The same outfit can't be entered twice on one day.
  unique (user_id, outfit_id, entry_date),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade
);

create index outfit_calendar_user_date_idx on public.outfit_calendar_entries (user_id, entry_date);
create index outfit_calendar_outfit_idx on public.outfit_calendar_entries (outfit_id);

create trigger outfit_calendar_entries_updated_at before update on public.outfit_calendar_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Weather location (spec §8.9) and AI-assist consent (spec §8.7), on preferences.
-- Location is only ever set by the user choosing a place; it is city-level.
-- ---------------------------------------------------------------------------
alter table public.user_preferences
  add column weather_location_name text check (char_length(weather_location_name) between 1 and 160),
  add column weather_latitude numeric(6, 3) check (weather_latitude between -90 and 90),
  add column weather_longitude numeric(7, 3) check (weather_longitude between -180 and 180),
  add column weather_timezone text check (weather_timezone ~ '^[A-Za-z0-9_+\-/]{1,64}$'),
  add column ai_consent_version text check (char_length(ai_consent_version) between 1 and 20),
  add column ai_consented_at timestamptz,
  add constraint weather_location_complete check (
    (weather_location_name is null and weather_latitude is null and weather_longitude is null)
    or (weather_location_name is not null and weather_latitude is not null and weather_longitude is not null)
  ),
  add constraint ai_consent_complete check ((ai_consent_version is null) = (ai_consented_at is null));

-- ---------------------------------------------------------------------------
-- Avatar profile (spec §8.10). Separate from the general profile. A row exists
-- only after explicit consent; withdrawing consent deletes the row and photo.
-- ---------------------------------------------------------------------------
create table public.avatar_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  consent_version text not null check (char_length(consent_version) between 1 and 20),
  consented_at timestamptz not null,
  measurement_unit text not null default 'cm' check (measurement_unit in ('cm', 'in')),
  height numeric(5, 1) check (height > 0 and height < 300),
  chest numeric(5, 1) check (chest > 0 and chest < 300),
  waist numeric(5, 1) check (waist > 0 and waist < 300),
  hips numeric(5, 1) check (hips > 0 and hips < 300),
  inseam numeric(5, 1) check (inseam > 0 and inseam < 300),
  reference_asset_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (reference_asset_id, user_id) references public.media_assets (id, user_id)
    on delete set null (reference_asset_id)
);

create unique index avatar_profiles_asset_unique on public.avatar_profiles (reference_asset_id)
  where reference_asset_id is not null;

create trigger avatar_profiles_updated_at before update on public.avatar_profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.outfit_calendar_entries enable row level security;
alter table public.avatar_profiles enable row level security;
revoke all on public.outfit_calendar_entries, public.avatar_profiles from anon;

do $$
declare t text;
begin
  foreach t in array array['outfit_calendar_entries', 'avatar_profiles']
  loop
    execute format('create policy %1$s_select_own on public.%1$s for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_insert_own on public.%1$s for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_update_own on public.%1$s for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy %1$s_delete_own on public.%1$s for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;
