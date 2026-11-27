# Architecture: Weekly Horse (a rebuild of monday.com's core Work Management features)

Built from `recon.md`, which is **unverified** against the real product (see its caveat). Re-check routes and the column list once the help center and API docs are readable.

## Stack

| layer | choice | why |
| --- | --- | --- |
| web | Next.js (App Router) + TypeScript | server actions and route handlers in one codebase, no separate API service |
| styling | Tailwind, tokens from replica-design | tokens-only rule in replica-build |
| grid | TanStack Table + TanStack Virtual, dnd-kit | the board is a virtualized editable grid; build on proven pieces rather than a custom one |
| database | Postgres on Supabase | one database, RLS, realtime and storage in one managed product |
| ORM | Drizzle | typed queries, plain SQL migrations, easy to hand-write the jsonb filters |
| auth | Supabase Auth (email + Google) | ties straight into RLS via `auth.uid()` |
| realtime | Supabase Realtime (postgres changes + presence) | covers live cell updates and presence without running a socket server |
| payments | Stripe Checkout + Billing, per-seat | recon plan model is per-seat tiers |
| email | Resend | invites, mentions, digests |
| jobs | Inngest | automation runs, retries, scheduled date-based triggers, idempotent by event id |
| files | Supabase Storage | files column, update attachments |
| hosting | Vercel | zero-config for Next.js |

One database, no microservices. Automations run as Inngest functions, not a separate engine.

## Schema

Tables: 22 (see `replica/schema.sql`). Access rules: **row level security** on Supabase. Two helpers, `is_member(account)` and `can_see_board(board)`, back every policy. `schema.sql` writes out the policies for boards, accounts and notifications; every other board-scoped table follows the same `can_see_board(board_id)` pattern (spelled out in the file's comment). Tables that lack a `board_id` today (updates, files) either join through items or get a denormalised `board_id` before the policies are applied. Decide this in the first migration.

Design decisions worth knowing:
- **Cell values are `jsonb` plus typed projection columns** (`text_value`, `num_value`, `date_start/end`). The jsonb holds the canonical per-type shape; the projections are what filter, sort and group-by index. The app writes both in one transaction.
- **Positions are `double precision`** (fractional indexing), so drag-reorder is one row update.
- **Subitems are items** with `parent_item_id`, so they reuse cells and updates. Their own columns are a v2 question.
- **Guests** are memberships with role `guest`, which `is_member` excludes; they only see boards they are in `board_members` for.
- **Automation runs** carry `event_id` (unique with automation id) for idempotency and `depth <= 5` as the loop guard. Monthly quota is a count over `automation_runs`.

Constraints the recon found: free plan limits boards (3 per the pricing summary), enforced in the create-board server action by counting non-archived boards for the account, and again by a check at the database level before public launch.

## API

Next.js server actions (`act:`) for in-app mutations, route handlers (`route:`) for anything external. All in-app calls go through the Supabase client under the user's JWT so RLS applies; admin-key calls are limited to webhooks and jobs.

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| act: signUp / signIn | email or Google auth, create account + workspace on first login | public | email, password or OAuth | session | F01 |
| act: createWorkspace | add a workspace | admin, member | name, kind | workspace | F01 |
| act: createBoard | add a board with default groups/columns/view; plan limit check | member+ | name, workspaceId, template? | board | F01 |
| act: updateBoard / archiveBoard | rename, visibility, archive | board owner, admin | patch | board | F01 |
| act: createGroup / updateGroup / reorderGroup | groups CRUD | editor+ | title, color, position | group | F01 |
| act: createItem / renameItem / moveItem / archiveItem | items CRUD, move between groups, reorder | editor+ | boardId, groupId, name, position | item | F01, F05 |
| act: createColumn / updateColumn / deleteColumn / reorderColumn | column CRUD and settings (labels, formats) | editor+ | type, title, settings | column | F03 |
| act: setCell | write a cell value (jsonb + projections), log activity, emit event | editor+ | itemId, columnId, value | cell | F02, F04 |
| act: bulkSetCells | paste/fill many cells in one transaction | editor+ | cells[] | count | F02 |
| act: changeColumnType | convert with a preview of what will be lost | editor+ | columnId, newType | column | F03 |
| route: GET /api/boards/:id/items | paged, filtered, sorted, grouped items with cells | viewer+ | filter, sort, groupBy, cursor | items[] | F05 |
| act: saveView / deleteView | persist a view config | editor+ | type, config | view | F05 |
| act: addUpdate / editUpdate / deleteUpdate | updates feed with replies and @mentions | editor+ | itemId, body | update | F04 |
| route: POST /api/files | upload to Storage, size and type limits, row in `files` | editor+ | multipart | file | F03 |
| act: createAutomation / toggleAutomation / deleteAutomation | recipe CRUD, validates trigger and action shapes | editor+ | trigger, conditions, actions | automation | F06 |
| act: inviteMember / acceptInvite / setRole / removeMember | membership and board sharing | admin, board owner | email, role, boardId? | invite | F07 |
| act: createForm / updateForm / toggleForm | board form config | editor+ | questions | form | F08 |
| route: POST /api/forms/:slug/submit | public submission becomes an item; rate limited, captcha | public | answers | item | F08 |
| act: createDashboard / addWidget / updateWidget | dashboards | member+ | boardIds, config | dashboard | F09 |
| route: GET /api/dashboards/:id/data | widget aggregates, respecting board permissions | member+ | widgetId | series | F09 |
| route: GET /api/search | search items and boards by name, then cell text | member+ | q | results | nav |
| act: markNotificationsRead | inbox | self | ids | count | F04 |
| route: GET /api/export/:boardId | CSV or XLSX export | editor+ | format | file | utility |

Webhooks in: Stripe (`checkout.session.completed`, `customer.subscription.updated/deleted`, `invoice.payment_failed`), Supabase Auth hook on signup.
Webhooks out: none in v1. Outgoing webhook as an automation action is a could-have.
Jobs (Inngest):
- `run-automation` — triggered by cell/item events; idempotent on `(automation_id, event_id)`; checks quota and depth.
- `date-triggers` — every 5 minutes, fires "date arrives / is X days before" automations.
- `send-notification-email` — batches mention and assignment emails; daily digest at user local morning.
- `invite-expiry` — daily, marks old invites expired.
- `plan-reconcile` — nightly, syncs seat count and plan from Stripe.
- `purge-archived` — weekly, hard-deletes items archived for over 30 days.

## The parts that bite

- **Typed columns:** every type needs a value shape, a validator, a renderer, an editor, a filter operator set, a sort rule and a projection into the typed columns. Define one `ColumnType` interface in code and implement it once per type; do not scatter `switch (type)`.
- **Concurrent edits:** last-write-wins per cell is enough for v1 (cells are independent rows). Reordering with fractional positions can collide; rebalance a group's positions when two neighbours get closer than 1e-6.
- **Realtime fan-out:** subscribe per board, not per table. Debounce the client optimistic state so the echo of your own write does not flicker.
- **Large boards:** virtualize rows, fetch items in pages of ~100 per group, and never load every cell for every item at once. Index the typed projections that filters hit.
- **Time zones:** store `timestamptz`; a Date column without time is a calendar date (`date`-only semantics in the jsonb as `YYYY-MM-DD`) and must not shift with the viewer's time zone. Timeline ranges are inclusive of both end days.
- **Idempotency:** Stripe webhooks and automation events arrive twice; both are keyed (`stripe_event_id` table, `automation_runs` unique key).
- **Automation loops:** an action that sets a status can trigger the automation that set it. Carry `depth` through the event chain and refuse past 5.
- **Permissions in aggregates:** dashboards that span boards must filter out boards the viewer cannot see, inside the query, not in the UI.
- **Rate limits and size limits:** per-account limits on API writes, 100 MB file cap at first, and a cap on rows per board (e.g. 20k) until performance is measured.
- **Search:** Postgres `tsvector` on item names and updates first; move to a search service only if it hurts.
- **Multi-tenancy:** `account_id` on top-level tables and RLS everywhere; a cross-tenant leak is the worst bug here, so write an RLS test per table.
- **GDPR deletion:** deleting a user nulls author fields where history must stay (`on delete set null` in activity and notifications) and removes memberships, profile and files. Export-my-data is a job.
- **Email deliverability:** SPF/DKIM/DMARC on the sending domain before invites go to real people.

## Build order

1. **Vertical slice** (screens S01, S03, S04, S05, S06 minimal; tables accounts, profiles, memberships, workspaces, boards, groups, columns, items, cell_values; routes signUp, createBoard, createGroup, createItem, createColumn, setCell). Types limited to status, people, date, text. Ugly is fine. Seed data for a demo board.
2. **Must-haves** by area, in this order:
   - columns: add/rename/delete/reorder, numbers, S07 column center
   - boards: drag reorder items/groups, filter/sort/group-by (S11)
   - items: detail panel and updates feed (S06)
   - sharing: invites and roles (S15, tables invites, board_members)
   - onboarding: S02
3. **Should-haves:** checkbox, dropdown, timeline and files columns; subitems; activity log; mentions and notifications (S16); kanban (S08) and calendar (S09) views; automations (S12, tables automations, automation_runs); roles and guests; realtime presence; global search.
4. **Could-haves:** dashboards (S14), forms (S19), Gantt with dependencies (S10), formula/mirror/connect-boards columns, billing (S18) and plan limits.
5. **Fixes from replica-entrepreneur**, once it has run.

Each milestone ends with the matching rows in `features.csv` set to `yes` and screenshots for replica-diff.
