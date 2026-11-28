-- Saved views: a name for a combination of search, filters, sort and grouping, shared with everyone on the board.
-- Same access rule as everything else on a board: readable by people who can read it, changed by people who can write it.

create table public.saved_views (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 4096),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index saved_views_name on public.saved_views (board_id, lower(trim(name)));
create index on public.saved_views (board_id);
create trigger touch before update on public.saved_views for each row execute function public.touch_updated_at();
-- stamp_author also fills created_by for saved views (same function as before, one more table)
create or replace function public.stamp_author() returns trigger language plpgsql as $$
begin
  -- a signed-in client can never choose these; server jobs (no session) may set them explicitly
  if tg_table_name = 'updates' then new.author_id = coalesce(auth.uid(), new.author_id); end if;
  if tg_table_name = 'cell_values' then new.updated_by = coalesce(auth.uid(), new.updated_by); new.updated_at = now(); end if;
  if tg_table_name in ('items','boards','automations','saved_views') and tg_op = 'INSERT' then new.created_by = coalesce(auth.uid(), new.created_by); end if;
  return new;
end $$;
create trigger stamp before insert on public.saved_views for each row execute function public.stamp_author();

alter table public.saved_views enable row level security;
create policy saved_views_read on public.saved_views for select using (public.can_read_board(board_id));
create policy saved_views_insert on public.saved_views for insert with check (public.can_write_board(board_id));
create policy saved_views_update on public.saved_views for update using (public.can_write_board(board_id)) with check (public.can_write_board(board_id));
create policy saved_views_delete on public.saved_views for delete using (public.can_write_board(board_id));

grant select, insert, update, delete on public.saved_views to authenticated;
