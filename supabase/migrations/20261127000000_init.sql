-- Weekly Horse: schema, access rules and server-side business rules.
-- Runs on Supabase (Postgres 15+). Access control is row level security on every table:
-- a user can only touch rows of accounts they belong to, and what they may do depends on their role.
-- Times are timestamptz (UTC). Replaces the browser-only data layer in lib/store.ts.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- accounts and people

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  plan text not null default 'free' check (plan in ('free','basic','standard','pro')),
  seats int not null default 1 check (seats between 1 and 500),
  billing_period text not null default 'annual' check (billing_period in ('annual','monthly')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text not null default 'none'
    check (subscription_status in ('none','trialing','active','past_due','canceled','unpaid','incomplete')),
  current_period_end timestamptz,
  billing_event_at timestamptz,                       -- time of the newest Stripe event applied; older events are ignored
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member','viewer','guest')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, user_id)
);
create index on public.memberships (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin','member','viewer','guest')),
  token_hash text not null unique,                   -- sha256 of the emailed token; the token itself is never stored
  invited_by uuid not null references public.profiles(id) on delete cascade,
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index on public.invites (account_id);
create index on public.invites (lower(email));
create unique index invites_one_open_per_email on public.invites (account_id, lower(email)) where accepted_at is null;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.workspaces (account_id);

-- ---------------------------------------------------------------- boards and work

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  tone text not null default 'teal',
  visibility text not null default 'main' check (visibility in ('main','private')),
  created_by uuid references public.profiles(id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.boards (account_id, archived_at);
create index on public.boards (workspace_id);

-- who can see a private board, and guests (who see only boards they are added to)
create table public.board_members (
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index on public.board_members (user_id);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  tone text not null default 'sky',
  position double precision not null default 0,
  collapsed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.groups (board_id, position);

create table public.columns (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  type text not null check (type in ('status','people','date','timeline','text','numbers')),
  title text not null check (length(trim(title)) between 1 and 80),
  settings jsonb not null default '{}',               -- status labels, number unit
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.columns (board_id, position);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 500),
  position double precision not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.items (board_id, group_id, position);

-- one row per (item, column). board_id is filled in by a trigger from the item, never trusted from the client.
create table public.cell_values (
  item_id uuid not null references public.items(id) on delete cascade,
  column_id uuid not null references public.columns(id) on delete cascade,
  board_id uuid not null references public.boards(id) on delete cascade,
  value jsonb not null default 'null',
  text_value text,
  num_value numeric,
  date_start date,
  date_end date,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (item_id, column_id)
);
create index on public.cell_values (column_id, text_value);
create index on public.cell_values (column_id, num_value);
create index on public.cell_values (column_id, date_start);
create index on public.cell_values (board_id);

create table public.updates (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  board_id uuid not null references public.boards(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 10000),
  mentions uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.updates (item_id, created_at);

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  board_id uuid not null references public.boards(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,   -- null = an automation
  text text not null,
  created_at timestamptz not null default now()
);
create index on public.activity_log (item_id, created_at desc);

create table public.automations (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  name text not null,
  enabled boolean not null default true,
  trigger jsonb not null,
  action jsonb not null,
  runs int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.automations (board_id, enabled);

create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid not null references public.automations(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  event_id uuid not null,                              -- source event, so a retried job cannot run twice
  depth int not null default 0 check (depth between 0 and 5),   -- loop guard
  status text not null check (status in ('ok','failed','skipped')),
  error text,
  created_at timestamptz not null default now(),
  unique (automation_id, event_id)
);
create index on public.automation_runs (account_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('mention','assigned','automation')),
  item_id uuid references public.items(id) on delete cascade,
  board_id uuid references public.boards(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  text text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, read_at, created_at desc);

create table public.forms (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null unique references public.boards(id) on delete cascade,
  public_slug text not null unique check (public_slug ~ '^[a-z0-9-]{6,80}$'),
  title text not null default 'Send a request',
  intro text not null default '',
  enabled boolean not null default true,
  questions jsonb not null default '[]',               -- [{columnId|'name', label, required}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Stripe sends events more than once; the id is the idempotency key. No policies: only the server (service role) touches it.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

-- ---------------------------------------------------------------- helper functions

create or replace function public.account_of_board(b uuid) returns uuid
language sql stable security definer set search_path = public as $$ select account_id from boards where id = b $$;

-- role of the signed-in user in an account (null = not a member)
create or replace function public.my_role(acc uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from memberships where account_id = acc and user_id = auth.uid()
$$;

create or replace function public.can_read_board(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from boards bo
    where bo.id = b and (
      (bo.visibility = 'main' and public.my_role(bo.account_id) in ('admin','member','viewer'))
      or public.my_role(bo.account_id) = 'admin'
      or exists (select 1 from board_members bm where bm.board_id = bo.id and bm.user_id = auth.uid())
    ))
$$;

create or replace function public.can_write_board(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from boards bo
    where bo.id = b and (
      (bo.visibility = 'main' and public.my_role(bo.account_id) in ('admin','member'))
      or public.my_role(bo.account_id) = 'admin'
      or exists (select 1 from board_members bm where bm.board_id = bo.id and bm.user_id = auth.uid() and bm.role in ('owner','editor'))
    ))
$$;

-- ---------------------------------------------------------------- triggers: server-owned columns and business rules

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['accounts','profiles','memberships','workspaces','boards','groups','columns','items','automations','forms'] loop
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- board_id and author are copied from the item and the session, so a client cannot attach rows to a board it does not own.
create or replace function public.fill_from_item() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select board_id into new.board_id from items where id = new.item_id;
  if new.board_id is null then raise exception 'item not found' using errcode = '23503'; end if;
  return new;
end $$;
create trigger fill_board before insert or update of item_id on public.cell_values for each row execute function public.fill_from_item();
create trigger fill_board before insert or update of item_id on public.updates for each row execute function public.fill_from_item();
create trigger fill_board before insert or update of item_id on public.activity_log for each row execute function public.fill_from_item();

create or replace function public.stamp_author() returns trigger language plpgsql as $$
begin
  -- a signed-in client can never choose these; server jobs (no session) may set them explicitly
  if tg_table_name = 'updates' then new.author_id = coalesce(auth.uid(), new.author_id); end if;
  if tg_table_name = 'cell_values' then new.updated_by = coalesce(auth.uid(), new.updated_by); new.updated_at = now(); end if;
  if tg_table_name in ('items','boards','automations') and tg_op = 'INSERT' then new.created_by = coalesce(auth.uid(), new.created_by); end if;
  return new;
end $$;
create trigger stamp before insert or update on public.updates for each row execute function public.stamp_author();
create trigger stamp before insert or update on public.cell_values for each row execute function public.stamp_author();
create trigger stamp before insert on public.items for each row execute function public.stamp_author();
create trigger stamp before insert on public.boards for each row execute function public.stamp_author();
create trigger stamp before insert on public.automations for each row execute function public.stamp_author();

-- keep the typed columns used for filtering and sorting in step with the JSON value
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
  end if;
  return new;
end $$;
create trigger project before insert or update of value on public.cell_values for each row execute function public.project_cell();

-- Free plan: 3 boards. Checked here so no client or route can skip it.
create or replace function public.enforce_board_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare p text; n int;
begin
  select plan into p from accounts where id = new.account_id;
  if p = 'free' then
    select count(*) into n from boards where account_id = new.account_id and archived_at is null;
    if n >= 3 then raise exception 'board_limit: the Free plan allows 3 boards' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger board_limit before insert on public.boards for each row execute function public.enforce_board_limit();

-- guests need a paid plan
create or replace function public.enforce_guest_plan() returns trigger language plpgsql security definer set search_path = public as $$
declare p text;
begin
  if new.role = 'guest' then
    select plan into p from accounts where id = new.account_id;
    if p = 'free' then raise exception 'guest_plan: guests need a paid plan' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger guest_plan before insert or update of role on public.memberships for each row execute function public.enforce_guest_plan();
create trigger guest_plan_invite before insert on public.invites for each row execute function public.enforce_guest_plan();

-- an account always keeps at least one admin
create or replace function public.keep_one_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    if not exists (select 1 from memberships where account_id = old.account_id and role = 'admin' and id <> old.id)
       and exists (select 1 from accounts where id = old.account_id) then
      raise exception 'last_admin: an account needs at least one admin' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger keep_admin before update of role or delete on public.memberships for each row execute function public.keep_one_admin();

-- mentions become notifications (never self-notify)
create or replace function public.notify_mentions() returns trigger language plpgsql security definer set search_path = public as $$
declare iname text; uid uuid;
begin
  select name into iname from items where id = new.item_id;
  foreach uid in array new.mentions loop
    if uid <> new.author_id and exists (select 1 from memberships m join boards b on b.account_id = m.account_id where b.id = new.board_id and m.user_id = uid) then
      insert into notifications (user_id, kind, item_id, board_id, actor_id, text)
      values (uid, 'mention', new.item_id, new.board_id, new.author_id, 'mentioned you in "' || left(iname, 40) || '"');
    end if;
  end loop;
  return new;
end $$;
create trigger mentions after insert on public.updates for each row execute function public.notify_mentions();

-- assigning someone to an item notifies them
create or replace function public.notify_assignment() returns trigger language plpgsql security definer set search_path = public as $$
declare ctype text; iname text; uid text; old_ids jsonb;
begin
  select type into ctype from columns where id = new.column_id;
  if ctype <> 'people' or jsonb_typeof(new.value) <> 'array' then return new; end if;
  old_ids = case when tg_op = 'UPDATE' and jsonb_typeof(old.value) = 'array' then old.value else '[]'::jsonb end;
  select name into iname from items where id = new.item_id;
  for uid in select jsonb_array_elements_text(new.value) loop
    if not old_ids ? uid and uid::uuid <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
       and exists (select 1 from memberships m join boards b on b.account_id = m.account_id where b.id = new.board_id and m.user_id = uid::uuid) then
      insert into notifications (user_id, kind, item_id, board_id, actor_id, text)
      values (uid::uuid, 'assigned', new.item_id, new.board_id, auth.uid(), 'assigned you to "' || left(iname, 40) || '"');
    end if;
  end loop;
  return new;
end $$;
create trigger assignment after insert or update of value on public.cell_values for each row execute function public.notify_assignment();

-- ---------------------------------------------------------------- sign up, account bootstrap, invites, deletion

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, name) values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- first sign in: make an account, make the caller its admin, and give it a workspace
create or replace function public.create_account(account_name text, workspace_name text default 'Studio') returns uuid
language plpgsql security definer set search_path = public as $$
declare acc uuid;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  insert into accounts (name) values (account_name) returning id into acc;
  insert into memberships (account_id, user_id, role) values (acc, auth.uid(), 'admin');
  insert into workspaces (account_id, name) values (acc, workspace_name);
  return acc;
end $$;

-- admins invite; only the hash of the emailed token is stored
create or replace function public.invite_member(acc uuid, invitee text, invite_role text, token_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare iid uuid;
begin
  if public.my_role(acc) is distinct from 'admin' then raise exception 'only admins can invite' using errcode = '42501'; end if;
  if invitee !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'invalid email' using errcode = '22023'; end if;
  if exists (select 1 from memberships m join profiles p on p.id = m.user_id where m.account_id = acc and lower(p.email) = lower(invitee)) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  insert into invites (account_id, email, role, token_hash, invited_by) values (acc, lower(invitee), invite_role, token_hash, auth.uid()) returning id into iid;
  return iid;
end $$;

-- the invited person proves the address by being signed in with it
create or replace function public.accept_invite(token_hash_in text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv invites; myemail text;
begin
  select lower(email) into myemail from profiles where id = auth.uid();
  select * into inv from invites where token_hash = token_hash_in and accepted_at is null and expires_at > now();
  if inv.id is null then raise exception 'invite_invalid' using errcode = 'P0001'; end if;
  if lower(inv.email) <> myemail then raise exception 'invite_wrong_user' using errcode = '42501'; end if;
  insert into memberships (account_id, user_id, role) values (inv.account_id, auth.uid(), inv.role) on conflict (account_id, user_id) do nothing;
  update invites set accepted_at = now() where id = inv.id;
  return inv.account_id;
end $$;

-- delete the caller's data. Refuses if they are the only admin of an account that still has other people.
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = public as $$
declare acc record;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  for acc in select m.account_id from memberships m where m.user_id = auth.uid() and m.role = 'admin' loop
    if not exists (select 1 from memberships where account_id = acc.account_id and role = 'admin' and user_id <> auth.uid()) then
      if exists (select 1 from memberships where account_id = acc.account_id and user_id <> auth.uid()) then
        raise exception 'sole_admin: hand over admin rights before deleting your account' using errcode = 'P0001';
      end if;
      delete from accounts where id = acc.account_id;
    end if;
  end loop;
  delete from profiles where id = auth.uid();    -- the route then deletes the auth user
end $$;

-- ---------------------------------------------------------------- public forms (anonymous)

create or replace function public.get_public_form(slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f forms; cols jsonb;
begin
  select * into f from forms where public_slug = slug;
  if f.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'type', c.type, 'title', c.title, 'settings', c.settings)), '[]')
    into cols from columns c where c.board_id = f.board_id and c.type <> 'people';
  return jsonb_build_object('title', f.title, 'intro', f.intro, 'enabled', f.enabled, 'questions', f.questions, 'columns', cols);
end $$;

create or replace function public.submit_form(slug text, answers jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare f forms; q jsonb; grp uuid; iid uuid; raw text; col columns; val jsonb;
begin
  select * into f from forms where public_slug = slug;
  if f.id is null or not f.enabled then raise exception 'form_closed' using errcode = 'P0001'; end if;
  for q in select * from jsonb_array_elements(f.questions) loop
    if (q ->> 'required')::boolean and coalesce(trim(answers ->> (q ->> 'columnId')), '') = '' then
      raise exception 'required: %', q ->> 'label' using errcode = '22023';
    end if;
  end loop;
  if length(coalesce(answers ->> 'name', '')) > 500 then raise exception 'too long' using errcode = '22023'; end if;
  select id into grp from groups where board_id = f.board_id order by position limit 1;
  if grp is null then raise exception 'no group' using errcode = 'P0001'; end if;
  insert into items (board_id, group_id, name)
    values (f.board_id, grp, coalesce(nullif(trim(answers ->> 'name'), ''), 'New request')) returning id into iid;
  for q in select * from jsonb_array_elements(f.questions) loop
    continue when (q ->> 'columnId') = 'name';
    raw = trim(coalesce(answers ->> (q ->> 'columnId'), ''));
    continue when raw = '';
    select * into col from columns where id = (q ->> 'columnId')::uuid and board_id = f.board_id;
    continue when col.id is null;
    val = case col.type when 'numbers' then to_jsonb(raw::numeric) else to_jsonb(raw) end;
    insert into cell_values (item_id, column_id, value) values (iid, col.id, val);
  end loop;
  return iid;
end $$;

-- ---------------------------------------------------------------- row level security

alter table public.accounts enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table public.workspaces enable row level security;
alter table public.boards enable row level security;
alter table public.board_members enable row level security;
alter table public.groups enable row level security;
alter table public.columns enable row level security;
alter table public.items enable row level security;
alter table public.cell_values enable row level security;
alter table public.updates enable row level security;
alter table public.activity_log enable row level security;
alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
alter table public.notifications enable row level security;
alter table public.forms enable row level security;
alter table public.stripe_events enable row level security;   -- no policy: service role only

-- accounts: members read; admins may rename. Plan and billing columns are written by the Stripe webhook only.
create policy accounts_read on public.accounts for select using (public.my_role(id) in ('admin','member','viewer'));
create policy accounts_rename on public.accounts for update using (public.my_role(id) = 'admin') with check (public.my_role(id) = 'admin');

create policy profiles_read on public.profiles for select using (
  id = auth.uid() or exists (select 1 from memberships a join memberships b on a.account_id = b.account_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy profiles_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy memberships_read on public.memberships for select using (user_id = auth.uid() or public.my_role(account_id) in ('admin','member','viewer'));
create policy memberships_admin_write on public.memberships for update using (public.my_role(account_id) = 'admin') with check (public.my_role(account_id) = 'admin');
create policy memberships_admin_delete on public.memberships for delete using (public.my_role(account_id) = 'admin' or user_id = auth.uid());

create policy invites_admin on public.invites for select using (public.my_role(account_id) = 'admin');
create policy invites_admin_delete on public.invites for delete using (public.my_role(account_id) = 'admin');

create policy workspaces_read on public.workspaces for select using (public.my_role(account_id) in ('admin','member','viewer'));
create policy workspaces_write on public.workspaces for update using (public.my_role(account_id) = 'admin') with check (public.my_role(account_id) = 'admin');

create policy boards_read on public.boards for select using (public.can_read_board(id));
create policy boards_insert on public.boards for insert with check (public.my_role(account_id) in ('admin','member'));
create policy boards_update on public.boards for update using (public.can_write_board(id)) with check (public.can_write_board(id) and account_id = public.account_of_board(id));
create policy boards_delete on public.boards for delete using (public.my_role(account_id) = 'admin');

create policy board_members_read on public.board_members for select using (user_id = auth.uid() or public.can_write_board(board_id));
create policy board_members_write on public.board_members for all using (public.my_role(public.account_of_board(board_id)) = 'admin')
  with check (public.my_role(public.account_of_board(board_id)) = 'admin');

-- everything that hangs off a board follows the same two rules: readable if you can read the board, writable if you can write it
do $$ declare t text; begin
  foreach t in array array['groups','columns','items','cell_values','automations','forms'] loop
    execute format('create policy %1$s_read on public.%1$s for select using (public.can_read_board(board_id))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert with check (public.can_write_board(board_id))', t);
    execute format('create policy %1$s_update on public.%1$s for update using (public.can_write_board(board_id)) with check (public.can_write_board(board_id))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete using (public.can_write_board(board_id))', t);
  end loop;
end $$;
create policy updates_read on public.updates for select using (public.can_read_board(board_id));
create policy updates_insert on public.updates for insert with check (public.can_write_board(board_id));
create policy updates_delete on public.updates for delete using (author_id = auth.uid() and public.can_write_board(board_id));
create policy activity_read on public.activity_log for select using (public.can_read_board(board_id));
create policy activity_insert on public.activity_log for insert with check (public.can_write_board(board_id));
create policy runs_read on public.automation_runs for select using (public.my_role(account_id) in ('admin','member'));

create policy notifications_own_read on public.notifications for select using (user_id = auth.uid());
create policy notifications_own_update on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- grants (Supabase roles)

grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.stripe_events from authenticated;
revoke insert, delete on public.accounts, public.profiles, public.workspaces from authenticated;
revoke insert on public.memberships, public.invites, public.notifications from authenticated;   -- via create_account / invite_member / triggers
revoke update on public.accounts from authenticated;
grant update (name) on public.accounts to authenticated;                                          -- plan and billing: webhook only
revoke update on public.memberships from authenticated;
grant update (role) on public.memberships to authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_role(uuid), public.can_read_board(uuid), public.can_write_board(uuid), public.account_of_board(uuid) to authenticated, anon;
grant execute on function public.create_account(text, text), public.invite_member(uuid, text, text, text),
  public.accept_invite(text), public.delete_my_data() to authenticated;
grant execute on function public.get_public_form(text), public.submit_form(text, jsonb) to anon, authenticated;
