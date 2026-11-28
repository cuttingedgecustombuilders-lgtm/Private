-- Search across boards. Runs as the caller (security invoker), so row level security decides what each person can find:
-- nobody gets a hit on a board they cannot read. Case and accents are ignored; every word must match.

create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- unaccent() is not marked immutable, so it is wrapped to be usable in an index
create or replace function public.immutable_unaccent(t text) returns text
language sql immutable parallel safe set search_path = public as $$ select unaccent('unaccent', t) $$;

create index items_name_trgm on public.items using gin (public.immutable_unaccent(lower(name)) gin_trgm_ops);
create index boards_name_trgm on public.boards using gin (public.immutable_unaccent(lower(name)) gin_trgm_ops);

-- what a person typed -> LIKE patterns: % _ and \ are ordinary characters; at most 8 words
create or replace function public.search_terms(q text) returns text[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg('%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%'), '{}')
  from (select unnest((regexp_split_to_array(lower(public.immutable_unaccent(trim(coalesce(q, '')))), '\s+'))[1:8]) w) t
  where w <> ''
$$;

create or replace function public.search_all(q text, max_boards int default 6, max_items int default 20)
returns table (kind text, id uuid, board_id uuid, title text, context text, score int)
language sql stable set search_path = public as $$
  with t as (select public.search_terms(q) terms)
  (select 'board'::text, b.id, b.id, b.name, 'Board'::text,
          case when public.immutable_unaccent(lower(b.name)) like (select replace(terms[1], '%', '') || '%' from t) then 60 else 30 end
   from boards b, t
   where cardinality(t.terms) > 0 and b.archived_at is null
     and not exists (select 1 from unnest(t.terms) w where public.immutable_unaccent(lower(b.name || ' ' || b.description)) not like w escape '\')
   order by 6 desc, b.name limit least(greatest(max_boards, 0), 20))
  union all
  (select case when i.parent_item_id is null then 'item' else 'subitem' end, i.id, i.board_id, i.name, b.name,
          case when public.immutable_unaccent(lower(i.name)) like (select replace(terms[1], '%', '') || '%' from t) then 100 else 30 end
   from items i join boards b on b.id = i.board_id, t
   where cardinality(t.terms) > 0 and i.archived_at is null and b.archived_at is null
     and not exists (select 1 from unnest(t.terms) w where public.immutable_unaccent(lower(i.name)) not like w escape '\')
   order by 6 desc, i.name limit least(greatest(max_items, 0), 50))
$$;

grant execute on function public.search_all(text, int, int), public.search_terms(text), public.immutable_unaccent(text) to authenticated;
