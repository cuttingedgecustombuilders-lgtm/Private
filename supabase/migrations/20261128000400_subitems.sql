-- Subitems: an item that belongs to another item. One level only (a subitem cannot have subitems).
-- Subitems use the board's columns, live on the same board, and always sit in their parent's group.

alter table public.items add column parent_item_id uuid references public.items(id) on delete cascade;
create index on public.items (parent_item_id);

create or replace function public.enforce_subitem() returns trigger language plpgsql security definer set search_path = public as $$
declare p items;
begin
  if new.parent_item_id is null then return new; end if;
  if new.parent_item_id = new.id then raise exception 'an item cannot be its own parent' using errcode = '22023'; end if;
  select * into p from items where id = new.parent_item_id;
  if p.id is null then raise exception 'parent item not found' using errcode = '23503'; end if;
  if p.board_id <> new.board_id then raise exception 'a subitem must be on the same board as its parent' using errcode = '22023'; end if;
  if p.parent_item_id is not null then raise exception 'subitems cannot have subitems' using errcode = '22023'; end if;
  if exists (select 1 from items where parent_item_id = new.id) then raise exception 'an item with subitems cannot become a subitem' using errcode = '22023'; end if;
  new.group_id := p.group_id;                                  -- whatever the client sent, it stays in its parent's group
  return new;
end $$;
create trigger subitem_rules before insert or update of parent_item_id, board_id on public.items for each row execute function public.enforce_subitem();

-- when a parent moves to another group, its subitems go with it
create or replace function public.sync_subitem_group() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update items set group_id = new.group_id where parent_item_id = new.id and group_id is distinct from new.group_id;
  return null;
end $$;
create trigger subitem_group after update of group_id on public.items for each row when (old.group_id is distinct from new.group_id) execute function public.sync_subitem_group();
