-- A "long text" column type: several lines, up to 5,000 characters.
-- The typed column used for search and sort keeps only the first 200 characters, so one big note cannot bloat an index.

alter table public.columns drop constraint columns_type_check;
alter table public.columns add constraint columns_type_check
  check (type in ('status','people','date','timeline','text','long_text','numbers'));

create or replace function public.project_cell() returns trigger language plpgsql as $$
declare ctype text;
begin
  select type into ctype from columns where id = new.column_id;
  new.text_value = null; new.num_value = null; new.date_start = null; new.date_end = null;
  if jsonb_typeof(new.value) = 'null' then return new; end if;
  if ctype = 'numbers' and jsonb_typeof(new.value) = 'number' then new.num_value = (new.value #>> '{}')::numeric;
  elsif ctype = 'date' and jsonb_typeof(new.value) = 'string' then new.date_start = (new.value #>> '{}')::date; new.date_end = new.date_start;
  elsif ctype = 'timeline' and jsonb_typeof(new.value) = 'array' and jsonb_array_length(new.value) = 2 then
    new.date_start = (new.value ->> 0)::date; new.date_end = (new.value ->> 1)::date;
    if new.date_end < new.date_start then raise exception 'timeline end is before start' using errcode = '22023'; end if;
  elsif ctype in ('text','status') and jsonb_typeof(new.value) = 'string' then new.text_value = new.value #>> '{}';
  elsif ctype = 'long_text' and jsonb_typeof(new.value) = 'string' then
    if length(new.value #>> '{}') > 5000 then raise exception 'long text is limited to 5000 characters' using errcode = '22023'; end if;
    new.text_value = left(new.value #>> '{}', 200);
  end if;
  return new;
end $$;
