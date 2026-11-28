-- Editing a status column's labels, as one safe step.
-- Runs as the caller (security invoker), so row level security decides who may do it: only people who can write the board.
-- Rules match lib/labels.ts: 1 to 12 labels, unique names (ignoring case), names up to 30 characters, one of 8 colours.
-- Removing a label clears it from every item that used it and pauses automations that depend on it, so nothing points at a label that is gone.

create or replace function public.update_status_labels(col uuid, new_labels jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare
  c columns; l jsonb; n int; nm text; seen text[] := '{}';
  old_ids text[]; new_ids text[]; removed text[]; cleared int := 0; paused int := 0;
begin
  select * into c from columns where id = col;
  if c.id is null then raise exception 'column not found' using errcode = 'P0002'; end if;      -- invisible to the caller counts as not found
  if c.type <> 'status' then raise exception 'not a status column' using errcode = '22023'; end if;
  if not public.can_write_board(c.board_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(new_labels) <> 'array' then raise exception 'labels must be a list' using errcode = '22023'; end if;
  n := jsonb_array_length(new_labels);
  if n < 1 then raise exception 'keep at least one label' using errcode = '22023'; end if;
  if n > 12 then raise exception 'a column can have up to 12 labels' using errcode = '22023'; end if;
  for l in select * from jsonb_array_elements(new_labels) loop
    nm := lower(trim(coalesce(l ->> 'name', '')));
    if nm = '' then raise exception 'every label needs a name' using errcode = '22023'; end if;
    if length(nm) > 30 then raise exception 'label names are 30 characters or fewer' using errcode = '22023'; end if;
    if nm = any(seen) then raise exception 'label names must be different' using errcode = '22023'; end if;
    if not coalesce((l ->> 'tone') = any (array['sage','amber','coral','sky','violet','rose','slate','teal']), false) then
      raise exception 'pick one of the eight colours' using errcode = '22023';
    end if;
    if coalesce(l ->> 'id', '') = '' then raise exception 'every label needs an id' using errcode = '22023'; end if;
    seen := seen || nm;
  end loop;

  select coalesce(array_agg(e ->> 'id'), '{}') into old_ids from jsonb_array_elements(coalesce(c.settings -> 'labels', '[]')) e;
  select coalesce(array_agg(e ->> 'id'), '{}') into new_ids from jsonb_array_elements(new_labels) e;
  select coalesce(array_agg(x), '{}') into removed from unnest(old_ids) x where x <> all (new_ids);

  if array_length(removed, 1) > 0 then
    update cell_values set value = 'null'::jsonb where column_id = col and jsonb_typeof(value) = 'string' and (value #>> '{}') = any (removed);
    get diagnostics cleared = row_count;
    update automations set enabled = false, updated_at = now()
     where board_id = c.board_id and enabled
       and ((trigger ->> 'labelId') = any (removed) or (action ->> 'labelId') = any (removed));
    get diagnostics paused = row_count;
  end if;
  update columns set settings = jsonb_set(settings, '{labels}', new_labels) where id = col;
  return jsonb_build_object('cleared', cleared, 'paused', paused);
end $$;

grant execute on function public.update_status_labels(uuid, jsonb) to authenticated;
