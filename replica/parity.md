# Parity report: Weekly Horse vs monday.com (Work Management slice)

Date: 2026-11-27. Build: `322d496`.

**Verdict: not shippable.** 8 of 15 must-haves are not finished, and the clone has no live database yet (it runs on browser-only demo data). No S1 or S2 bug is open (`replica/bugs.md`).

## Read this first: what this score measures

The score compares the clone against `replica/features.csv`, and that list is **my inference of monday.com's features, not a checked inventory**. monday.com was blocked by this session's network, so I built the list from search summaries and general knowledge (see the caveat at the top of `recon.md`). So 59.9 means "59.9% of what I believe the original's core slice does". It could move once the real help center is read: features I missed would lower it, features I wrongly listed would raise it.

Two of the three steps this tool normally runs could not be done:

- **Layout diff: not run.** `replica/screens/` is empty. There are no screenshots of the original, so there is nothing to compare the 26 clone screenshots against. If you send screenshots from your own account (1440x900, same tab open), I will run `imgdiff.py` on them. Matching the original's layout is also not a goal: its look is its trade dress, and Weekly Horse deliberately has its own.
- **Behaviour diff: clone side only.** I could not use the original, so the "original does" column is unverified.

## Parity: 59.9 / 100

features 59.9  (34 counted, must-haves 7 of 15 done)

Not shippable yet: 8 must-have features are not done.

## By area, weakest first
- onboarding                    50.0  (1 features)
- workspaces                    50.0  (1 features)
- collaboration                 50.0  (2 features)
- automations                   50.0  (1 features)
- dashboards                    50.0  (1 features)
- sharing                       50.0  (2 features)
- forms                         50.0  (1 features)
- navigation                    50.0  (1 features)
- billing                       50.0  (1 features)
- items                         57.1  (3 features)
- columns                       57.4  (12 features)
- boards                        70.0  (5 features)
- views                         90.0  (3 features)

## Missing, in build order
- [must] boards: Drag to reorder items and groups, no  (kanban drag changes status only)
- [must] boards: Filter sort and group-by, partial  (filter by status and person, search, sort by any column; group-by missing; not saved per board)
- [must] columns: Add/rename/delete/reorder columns, partial  (add, rename, delete done; reorder missing)
- [must] columns: Status column with custom labels, partial  (status works with 3-5 preset labels; label editor missing)
- [must] columns: Text and long text columns, partial  (single-line text only)
- [must] onboarding: Sign up with email or Google, partial  (email sign up and sign in with validation; Google not connected; no real credentials checked until the backend pass; Backend pass: Supabase email and Google sign-in, password reset, verification, sign out everywhere written (lib/auth-client.ts, middleware, /auth/*); not yet run against a live project)
- [must] sharing: Invite members to a board or workspace, partial  (workspace-level invites with validation and pending state; no real email, no board-level sharing; Backend pass: hashed single-use 7-day invite tokens, admin-only, emailed through Resend; database rules tested, email not yet sent live)
- [must] workspaces: Create workspace, partial  (first workspace renamable in settings or onboarding; no second workspace)
- [should] collaboration: Realtime presence and live updates, no
- [should] columns: Checkbox and dropdown columns, no
- [should] columns: Files column, no
- [should] items: Subitems, no
- [should] automations: Automations: trigger condition action, partial  (quota per plan in original; 2 trigger types, 3 action types, loop guard (depth 5), monthly run meter; no conditions, no date triggers)
- [should] items: Activity log per item, partial  (status, people, number and rename changes logged)
- [should] navigation: Search across boards, partial  (button present but disabled)
- [should] sharing: Roles and guest access, partial  (gated to paid plans in original per review; roles editable by admins, last admin protected, guests gated to paid plans; roles do not yet restrict editing; Backend pass: roles enforced by row level security, tested with 21 database tests including a second company and viewers; guests limited to boards they are added to)
- [could] columns: Connect boards and mirror columns, no  (hard: cross-board data)
- [could] columns: Formula column, no
- [could] columns: Link/email/phone/rating columns, no
- [could] billing: Plans and billing with seats, partial  (own plan names and prices, yearly/monthly, seat count, board limit enforced on Free; no payment provider; Backend pass: Stripe Checkout, Customer Portal and a signature-verified, idempotent webhook written and tested offline; needs Stripe test keys to run live)
- [could] dashboards: Dashboard with chart and numbers widgets, partial  (4 stat tiles, 2 bar charts, due-soon list, board filter, table alternative; widgets are fixed, not user-built)
- [could] forms: WorkForms public intake form, partial  (public link, required questions, honeypot, closed state, answers become items; no file upload, no captcha, no custom branding; Backend pass: public submit goes through a database function with server-side validation, rate limit and honeypot)
- [could] views: Timeline and Gantt view, partial  (bars from a Timeline column, today marker, week scale, earlier/later; no drag to resize, no dependencies, no critical path)

## Left out on purpose (not scored)
- Integrations marketplace: partner ecosystem not rebuildable
- Native mobile apps: out of scope for web slice
- SSO and enterprise audit: enterprise governance deferred
- AI columns and assistant: out of scope
- CRM and dev products: separate products

## Behaviour (clone measured, original unverified)

| flow | original (from recon, unverified) | clone | note |
| --- | --- | --- | --- |
| F01 create a board | about 5 clicks | 3 steps: plus button, type a name, Enter | keep; Free plan stops the fourth board with an upgrade link |
| F02 change a status | 2 clicks | 2 clicks, or Enter, arrows, Enter by keyboard | keep |
| F03 add a column | pick type, configure | 2 clicks, type then rename in place | status labels cannot be edited yet: fix |
| F04 assign and notify | notification to the assignee | notification, no self-notify, inbox with deep link | no email or push yet |
| F05 switch view | table, kanban, calendar, timeline | same four, all share one filter and search | kanban and calendar do not support drag to reschedule: fix |
| F06 automations | recipe builder | recipe builder, 2 triggers, 3 actions, loop guard | no conditions or date triggers; runs in the browser only until a job runner exists: fix |
| F07 sharing | invite with role, guests on paid plans | same, with admin-only invites | no board-level sharing; database rules tested, nothing sent yet: fix |
| F08 forms | public form becomes an item | same, with a spam trap and closed state | no file upload: keep for now |
| F09 dashboard | widgets across boards | 4 fixed tiles, 2 charts, due-soon, board selector | widgets are not user-built: fix later |

## Where the clone already goes past the list

These are not scored (they are not in the original's list), but they are real: read-only roles enforced in the database, both light and dark themes with machine-checked contrast, keyboard operation of every menu and a screen-reader announcement on kanban moves, and an accessibility scan on every screen. The Free plan limits are also enforced in the database, not only in the interface.

## Top five to build next

Each is a must-have, ordered by how much score and trust it adds.

1. **Move the screens onto the real database** (needs your Supabase, Stripe and Resend keys, steps in `backend.md`). This turns three half-done must-haves (sign up, invites, roles) into real ones and unlocks everything that needs a server.
2. **Drag to reorder items, groups and columns.** Currently the only drag changes a status. Two must-haves.
3. **Edit status labels** (name, colour, add, remove). The status column is the heart of the product and today it has preset labels.
4. **Group by and saved views.** Filters and sort exist but reset on reload and cannot group.
5. **Long text and a second workspace.** The last two must-have gaps are small.

Finishing all eight open must-haves would lift the score from 59.9 to about 77.6 (computed from `features.csv`). Reaching the 80 needed for "shippable" also takes a few should-haves: subitems, search across boards, custom automation conditions.

## Not part of parity

The next lever is not parity but the thing that makes the clone worth choosing: `/replica-entrepreneur` reads what monday.com's own users complain about in public reviews, and turns it into fixes and a positioning angle. That is how a clone ends up better than the original instead of a copy.
