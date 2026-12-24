-- Atomic create/update of an outfit and its item associations.
-- SECURITY INVOKER: runs as the calling user, so RLS and the composite
-- same-owner foreign keys on outfit_items still apply.
create or replace function public.save_outfit(
  p_outfit_id uuid,
  p_name text,
  p_occasion text,
  p_style text,
  p_season text,
  p_notes text,
  p_items jsonb,
  p_source text default 'manual',
  p_recommendation_key text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 10 then
    raise exception 'invalid items' using errcode = '22023';
  end if;

  if p_outfit_id is null then
    insert into public.outfits (user_id, name, occasion, style, season, notes, source, recommendation_key)
    values (v_uid, p_name, p_occasion, p_style, p_season, p_notes, p_source, p_recommendation_key)
    returning id into v_id;
  else
    update public.outfits
       set name = p_name, occasion = p_occasion, style = p_style, season = p_season, notes = p_notes
     where id = p_outfit_id and user_id = v_uid
    returning id into v_id;
    if v_id is null then
      raise exception 'outfit not found' using errcode = 'P0002';
    end if;
    delete from public.outfit_items where outfit_id = v_id and user_id = v_uid;
  end if;

  insert into public.outfit_items (user_id, outfit_id, wardrobe_item_id, slot, position)
  select v_uid, v_id, (e ->> 'wardrobe_item_id')::uuid, e ->> 'slot', (ord - 1)::smallint
    from jsonb_array_elements(p_items) with ordinality as t(e, ord);

  return v_id;
end;
$$;

revoke all on function public.save_outfit(uuid, text, text, text, text, text, jsonb, text, text) from public, anon;
grant execute on function public.save_outfit(uuid, text, text, text, text, text, jsonb, text, text) to authenticated;
