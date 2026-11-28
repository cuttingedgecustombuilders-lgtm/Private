# Backend: Weekly Horse

Date: 2026-11-27. Built without any live accounts: no Supabase project, Stripe account or Resend account exists yet, and none were created. Everything that can be proven offline is proven; everything else is written and waits for your keys. The screens still run on the browser-only demo data (`lib/store.ts`) until step 3 below.

## Where things stand

| area | state | how it was checked |
| --- | --- | --- |
| Database schema, constraints, triggers | done | applied to a real PostgreSQL 16 along with `supabase/seed.sql` |
| Access rules (row level security) | done | 21 tests in `supabase/tests/rls.test.mjs`, plus 4 deliberate rule breakages that each made tests fail |
| Plan limits in the database (3 boards on Free, no guests on Free, last admin) | done | same tests |
| Stripe webhook logic (signature, repeats, retries, out of order, cancel, past due) | done offline | 17 tests in `tests/server.test.ts`, real Stripe signature code |
| Rate limiting, email templates, input schemas, redirect safety | done | same test file |
| Auth screens and calls (email, Google, reset, verification) | written | type-checked and the demo path is tested; **not run against Supabase** |
| Checkout, Customer Portal, invites, account deletion, public form route | written | type-checked; **not run against Supabase, Stripe or Resend** |
| Front end reads and writes the real database | **not started** | needs step 3 |
| Background jobs (automation runs, reminders, digests) | **not started** | needs a job runner (Inngest) |
| Google Calendar and other integrations | none in the feature matrix | nothing to build |

Run the checks yourself:

```bash
npm run test:server        # 17 tests, no network
npm run test:db            # 21 tests, needs a local Postgres (see below)
npm run test:e2e           # 75 browser tests on the demo data
```

`test:db` needs a Postgres it can create a throwaway database on. By default it connects to `postgresql://postgres@localhost:5433/postgres?host=/tmp`; set `TEST_DATABASE_URL` to use another. It never touches an existing database.

## What you do (accounts and keys are yours to create)

Nothing below can be done for you: it needs your accounts, your payment details and your domain. Never paste keys into chat; put them in `.env.local` (copy `.env.example`).

1. **Supabase** (supabase.com, free tier is fine to start)
   - Create a project. Copy the project URL, the anon key and the service role key into `.env.local`.
   - Run the migration: paste `supabase/migrations/20261127000000_init.sql` into the SQL editor, or `npx supabase db push` after linking. Optionally run `supabase/seed.sql` on a development project only.
   - Auth settings: turn **Confirm email** on; set the Site URL to your `NEXT_PUBLIC_SITE_URL`; add `<site>/auth/callback` to the allowed redirect URLs.
   - Google sign-in is optional: create an OAuth client in your own Google Cloud project, paste its id and secret in Supabase > Auth > Providers > Google. It only asks for basic profile and email, so Google's OAuth verification (the weeks-long review) is **not** needed. Adding Google Calendar later would need that review.
   - Backups: the free tier has none. Turn on daily backups (paid plan) before real customers arrive.
2. **Stripe** (stripe.com, stay in **test mode**)
   - Create three products (Starter, Team, Studio), each with a monthly and a yearly recurring price charged per seat. Put the six `price_...` ids in `.env.local` (names in `.env.example`).
   - Add a webhook endpoint at `<site>/api/stripe/webhook` for: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`. Copy its signing secret to `STRIPE_WEBHOOK_SECRET`. In development use `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
   - Customer Portal settings: allow cancelling, switching plan and changing the card.
   - Test cards: `4242 4242 4242 4242` works, `4000 0000 0000 0002` is declined.
3. **Resend** (resend.com): verify your sending domain (SPF, DKIM, and add a DMARC record), create a key, set `EMAIL_FROM`. Also point Supabase's own auth emails at your domain (Auth > SMTP settings) so confirmation and reset emails come from you.

When the keys are in, tell me and I will do step 3 (the data swap) and run the flows against the real services.

## Step 3 (next): move the screens onto the database

The functions in `lib/store.ts` become calls to the database. They already have the right shape:

| store function | becomes |
| --- | --- |
| `createBoard` | insert into `boards` (the trigger enforces the Free limit; map the `board_limit` error to the upgrade message) |
| `createWorkspace`, `deleteWorkspace`, `moveBoard` | `select create_workspace(account, name)`, `select delete_workspace(id)`, `update boards set workspace_id` (migration `20261128000300`; a trigger keeps the board inside its own account) |
| export | `lib/csv.ts` is plain TypeScript, so a server route can build the same file from rows the user may read (row level security applies to the query) |
| `moveItem`, `moveGroup`, `moveColumn` | update `position` (and `group_id` for an item) on `items`, `groups`, `columns`; `lib/order.ts` computes the new number and works unchanged. Reorder in one transaction when it renumbers. |
| long text columns | `columns.type = 'long_text'` and a 5,000 character limit checked by the `project_cell` trigger (migration `20261128000200`) |
| `createGroup`, `updateGroup`, `createItem`, `renameItem`, `archiveItem`, `createColumn`, `renameColumn`, `deleteColumn` | insert, update or delete on the same-named table |
| `saveView`, `updateView`, `deleteView` | insert, update, delete on `saved_views` (migration `20261128000100`) |
| `updateStatusLabels` | `select update_status_labels(column_id, labels)` (migration `20261128000000`) |
| `setCell` | upsert into `cell_values` (`value` as JSON; the trigger fills the typed columns, the board and the editor) |
| `addUpdate`, `deleteUpdate` | insert or delete on `updates` (mention notifications are created by a trigger) |
| `markNotificationsRead` | update `notifications.read_at` |
| `createAutomation`, `toggleAutomation`, `deleteAutomation` | `automations` table; **running** them moves to a server job (below) |
| `inviteMember` | `POST /api/invites` |
| `setMemberRole`, `removeMember` | update or delete on `memberships` |
| `saveForm` | `forms` table; public answers go through `POST /api/forms/<slug>/submit` |
| `setPlan` | removed: the plan changes only through Stripe (`/api/billing/checkout`, `/api/billing/portal`, webhook) |
| `signIn`, `signUp`, `switchUser` | `lib/auth-client.ts`; the "Viewing as" switcher is deleted |
| `canEdit` | the same rule as `can_write_board` in the database; the screens keep it only to hide controls |

Reads become queries filtered by row level security, with realtime subscriptions replacing the browser-tab sync. Until this step the live routes have no screen that calls them (except sign in, the public form and invites).

## Still to build in this area

- **Automation engine** as a job (Inngest): trigger, condition, action with a depth limit of 5 and a per-account monthly quota counted from `automation_runs`. Today it runs in the browser.
- Email for mentions and a daily digest (template for mentions exists in `lib/server/email.ts`), reminders for dates.
- Real rate limiting that works across several servers (the in-memory limiter is per process).
- Privacy policy and terms pages listing every processor: Supabase, Stripe, Resend, the host, any analytics.
- Optional: two-factor sign in, an admin screen for resending invites.

## Security checklist

- [x] Secrets only in environment variables; `.env*` is ignored by git (only `.env.example` is committed); the service role key is read only in server files that import `server-only`.
- [x] Input validated on the server with zod on every route (`lib/server/schemas.ts`, tested). The database also validates (lengths, roles, plan, timeline dates).
- [~] Authorisation on every read and write, tested with a second user: **done at the database** (21 tests, including a second company and four deliberate rule breakages that made tests fail). The routes also check admin rights, but they were not exercised live.
- [~] Rate limits: invites, checkout and portal, invite acceptance, account deletion and public form posts are limited. Supabase applies its own limits to sign up and password reset. The limiter is per process, so use a shared store (Upstash or similar) on a multi-server host.
- [x] Webhook signatures verified before anything is trusted; events are stored by id and applied once; late events cannot overwrite newer ones (tested).
- [x] Uploads: none exist yet, so there is nothing to limit. Add size and type limits and a separate bucket before adding any.
- [x] No user data in URLs or logs: logs carry event ids and error codes only. The one secret in a URL is the invite token, which is stored only as a hash, expires in 7 days, works once and only for the invited address.
- [x] Dependencies audited: `npm audit` reports 0 vulnerabilities (a patched `postcss` is forced through `overrides` in `package.json` because Next 15 bundles an older one). Re-run it before each release.
- [ ] Privacy policy lists every processor. Not written yet.

Other protections in place: emails escape all names (tested); the sign-in redirect cannot leave the site (tested); sign-in errors do not reveal whether an address has an account on password reset; session cookies are managed by Supabase's server library; "sign out everywhere" is available; account deletion refuses to orphan a team and removes everything else (tested), then deletes the sign-in.

## Cancelling

Cancelling is one click: the billing screen links to the Stripe Customer Portal, and a cancelled or unpaid subscription drops the account to the Free limits automatically (tested). Existing boards stay readable; new ones are blocked until under the limit.

## Subitems and search (migrations 20261128000400, 20261128000500)

| Store function | SQL |
| --- | --- |
| `createSubitem(parentId, name)` | insert into `items` with `parent_item_id`; trigger `enforce_subitem` allows one level, same board, copies the parent's group, rejects self-parent |
| `moveItem` (parent) | update `group_id`; trigger `sync_subitem_group` moves children |
| `archiveItem` (parent) | foreign key cascade removes subitems, cells, updates, activity |
| `search()` in `lib/search.ts` | `select * from search_all(q, max_boards, max_items)`: security invoker, so row level security hides boards the person cannot read; accent-blind via `immutable_unaccent`, trigram indexes |
