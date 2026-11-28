-- More than one workspace per account: create, delete, and move a board between them.
-- Workspaces group boards; people and billing stay at account level.

create unique index workspaces_name on public.workspaces (account_id, lower(trim(name)));

-- Admins only. Names are unique within the account (ignoring case) and an account has at most 20 workspaces.
create or replace function public.create_workspace(acc uuid, ws_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare wid uuid; n text := trim(coalesce(ws_name, ''));
begin
  if public.my_role(acc) is distinct from 'admin' then raise exception 'only admins can create workspaces' using errcode = '42501'; end if;
  if n = '' then raise exception 'give the workspace a name' using errcode = '22023'; end if;
  if length(n) > 80 then raise exception 'workspace names are 80 characters or fewer' using errcode = '22023'; end if;
  if (select count(*) from workspaces where account_id = acc) >= 20 then raise exception 'workspace_limit: an account can have up to 20 workspaces' using errcode = 'P0001'; end if;
  insert into workspaces (account_id, name) values (acc, n) returning id into wid;   -- a duplicate name stops here on the unique index
  return wid;
end $$;

-- Admins only, never the last one. This deletes the workspace's boards and everything on them, so the caller says what it deleted.
create or replace function public.delete_workspace(ws uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w workspaces; nb int; ni int;
begin
  select * into w from workspaces where id = ws;
  if w.id is null or public.my_role(w.account_id) is null then raise exception 'workspace not found' using errcode = 'P0002'; end if;
  if public.my_role(w.account_id) <> 'admin' then raise exception 'only admins can delete workspaces' using errcode = '42501'; end if;
  if (select count(*) from workspaces where account_id = w.account_id) <= 1 then raise exception 'last_workspace: an account needs at least one workspace' using errcode = 'P0001'; end if;
  select count(*) into nb from boards where workspace_id = ws;
  select count(*) into ni from items where board_id in (select id from boards where workspace_id = ws);
  delete from workspaces where id = ws;
  return jsonb_build_object('boards', nb, 'items', ni);
end $$;

-- A board can only live in a workspace of its own account, whatever a client sends.
create or replace function public.board_workspace_matches() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from workspaces where id = new.workspace_id and account_id = new.account_id) then
    raise exception 'that workspace belongs to a different account' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger board_workspace before insert or update of workspace_id, account_id on public.boards for each row execute function public.board_workspace_matches();

grant execute on function public.create_workspace(uuid, text), public.delete_workspace(uuid) to authenticated;
