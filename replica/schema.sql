-- Work-management clone schema. Postgres (Supabase). Access: row level security,
-- keyed on account membership. Times are timestamptz (UTC).
create extension if not exists pgcrypto;

create table accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free' check (plan in ('free','basic','standard','pro','enterprise')),
  seat_count int not null default 1,
  stripe_customer_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- profiles mirror auth.users (Supabase Auth)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member','viewer','guest')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, user_id)
);
create index on memberships (user_id);

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  name text not null,
  kind text not null default 'open' check (kind in ('open','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on workspaces (account_id);

create table folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  parent_id uuid references folders(id) on delete cascade,
  name text not null,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on folders (workspace_id, parent_id);

create table boards (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  folder_id uuid references folders(id) on delete set null,
  name text not null,
  visibility text not null default 'main' check (visibility in ('main','private','shareable')),
  created_by uuid not null references profiles(id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on boards (workspace_id, archived_at);
create index on boards (account_id);

-- per-board access for private boards and guests
create table board_members (
  board_id uuid not null references boards(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index on board_members (user_id);

create table groups (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  title text not null,
  color text not null default 'blue',
  position double precision not null default 0,
  collapsed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on groups (board_id, position);

create table columns (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  type text not null check (type in (
    'status','people','date','timeline','text','long_text','numbers','checkbox',
    'dropdown','link','email','phone','rating','files','formula','mirror','connect_boards')),
  title text not null,
  settings jsonb not null default '{}',   -- e.g. status labels [{id,name,color}]
  position double precision not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on columns (board_id, position);

create table items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  parent_item_id uuid references items(id) on delete cascade,  -- subitems
  name text not null,
  position double precision not null default 0,
  created_by uuid not null references profiles(id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on items (board_id, group_id, position);
create index on items (parent_item_id);

-- one row per (item, column); value shape depends on columns.type
create table cell_values (
  item_id uuid not null references items(id) on delete cascade,
  column_id uuid not null references columns(id) on delete cascade,
  board_id uuid not null references boards(id) on delete cascade,
  value jsonb not null default 'null',
  -- denormalised, typed projections for filter/sort (set by app on write)
  text_value text,
  num_value numeric,
  date_start timestamptz,
  date_end timestamptz,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now(),
  primary key (item_id, column_id)
);
create index on cell_values (column_id, text_value);
create index on cell_values (column_id, num_value);
create index on cell_values (column_id, date_start);
create index on cell_values (board_id);

create table updates (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  parent_id uuid references updates(id) on delete cascade,
  author_id uuid not null references profiles(id),
  body text not null,
  mentions uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on updates (item_id, created_at);

create table activity_log (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  item_id uuid references items(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index on activity_log (board_id, created_at desc);
create index on activity_log (item_id, created_at desc);

create table files (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  column_id uuid references columns(id) on delete set null,
  uploaded_by uuid not null references profiles(id),
  storage_path text not null,
  filename text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);
create index on files (item_id);

create table views (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  type text not null check (type in ('table','kanban','calendar','timeline','chart','form','workload')),
  name text not null,
  config jsonb not null default '{}',  -- filters, sort, group-by, kanban column id, date column ids
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on views (board_id, position);

create table automations (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  name text not null,
  trigger jsonb not null,      -- {type:'status_changed', column_id, to}
  conditions jsonb not null default '[]',
  actions jsonb not null,      -- [{type:'notify', user_id}, {type:'set_cell', ...}]
  enabled boolean not null default true,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on automations (board_id, enabled);

create table automation_runs (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid not null references automations(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  event_id uuid not null,          -- source event, for idempotency
  depth int not null default 0 check (depth <= 5),  -- loop guard
  status text not null check (status in ('ok','failed','skipped')),
  error text,
  created_at timestamptz not null default now(),
  unique (automation_id, event_id)
);
create index on automation_runs (account_id, created_at);  -- monthly quota counts

create table dashboards (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete set null,
  name text not null,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on dashboards (account_id);

create table dashboard_widgets (
  id uuid primary key default gen_random_uuid(),
  dashboard_id uuid not null references dashboards(id) on delete cascade,
  type text not null check (type in ('chart','numbers','battery','table')),
  board_ids uuid[] not null default '{}',
  config jsonb not null default '{}',
  position jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on dashboard_widgets (dashboard_id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('mention','assigned','status_changed','invite','automation')),
  item_id uuid references items(id) on delete cascade,
  board_id uuid references boards(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, read_at, created_at desc);

create table forms (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  group_id uuid references groups(id) on delete set null,
  public_slug text not null unique,
  title text not null,
  questions jsonb not null default '[]',  -- [{column_id, label, required}]
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id) on delete cascade,
  board_id uuid references boards(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin','member','viewer','guest')),
  token_hash text not null unique,
  invited_by uuid not null references profiles(id),
  accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index on invites (account_id);
create index on invites (lower(email));

-- ---- Access rules (RLS) ----
-- helper: is the caller a non-guest member of the account?
create or replace function is_member(acc uuid) returns boolean
language sql stable security definer as $$
  select exists (select 1 from memberships
                 where account_id = acc and user_id = auth.uid() and role <> 'guest');
$$;
-- helper: can the caller see this board?
create or replace function can_see_board(b uuid) returns boolean
language sql stable security definer as $$
  select exists (
    select 1 from boards bo where bo.id = b and (
      (bo.visibility <> 'private' and is_member(bo.account_id))
      or exists (select 1 from board_members bm where bm.board_id = bo.id and bm.user_id = auth.uid())
    ));
$$;

alter table boards enable row level security;
create policy boards_read on boards for select using (can_see_board(id));
create policy boards_write on boards for all using (can_see_board(id)) with check (is_member(account_id));
-- Same pattern for groups, columns, items, cell_values, updates, views, files,
-- activity_log, automations: `using (can_see_board(board_id))`. Items/updates/files
-- reach board_id via a join, or carry a denormalised board_id (cell_values already does).
-- Viewer role: write policies additionally require board_members.role in ('owner','editor')
-- or an account role of admin/member.
alter table accounts enable row level security;
create policy accounts_read on accounts for select using (is_member(id));
alter table notifications enable row level security;
create policy notif_own on notifications for all using (user_id = auth.uid());
