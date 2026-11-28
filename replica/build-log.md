# Build log: Weekly Horse

Stack deviation from architecture.md: plain CSS driven by the design tokens instead of Tailwind. Same token names, same rule (no raw colour values in components). Revisit if Tailwind is wanted before more screens land.
Data layer: in-memory store with localStorage persistence (`lib/store.ts`). Async functions are named and shaped like the planned server actions, so replica-backend swaps them without touching screens.

| ID | date | status | missing | notes |
| --- | --- | --- | --- | --- |
| shell | 2026-11-27 | done | search (disabled), real auth | all 19 screens routed; sidebar, home, token wiring, seed data |
| S03 Home | 2026-11-27 | done | recent/favourite sections | board cards, empty state |
| S04 Sidebar | 2026-11-27 | partial | folders, drag, workspace switcher, collapse to 60px | create board inline |
| S05 Board table | 2026-11-27 | partial | custom status labels, loading skeleton, row selection and bulk actions, density setting | popovers use fixed positioning because the table scrolls; every cell edits by click or keyboard (Enter opens, Esc closes) |
| S06 Item panel | 2026-11-27 | done | rich text, file uploads, subitems, resize, deep link | updates feed with @Name mentions (parsed and highlighted), activity tab, all cells editable, focus returns on close |
| S08 Kanban view | 2026-11-27 | done | lane reorder, lane colours editable, WIP limits | HTML5 drag plus a keyboard "move to" select with a live-region announcement |
| S09 Calendar view | 2026-11-27 | done | week view, drag to reschedule, multi-day ranges, only first date column | month grid, +N more, items without a date are counted |
| S11 Filter / sort bar | 2026-11-27 | partial | group-by, saved views, per-person quick filter avatars, filter on more column types | status, person, search, sort; state is per page visit, not saved |
| S12 Automations | 2026-11-27 | partial | conditions, date triggers, more actions, per-run history | recipe builder in a dialog; engine lives in the data layer with a depth-5 loop guard; recipes that retrigger themselves are refused at creation |
| S14 Dashboard | 2026-11-27 | partial | user-built widgets, saved layouts, line charts over time | charts are single-series bars in the accent colour with every row labelled; a multi-colour status palette failed the dataviz CVD check, so status identity rides on the row labels |
| S15 Share | 2026-11-27 | partial | board-level sharing, real email, role enforcement | admin-only invites, pending state, duplicate and format errors, guests locked on Free plan |
| S16 Inbox | 2026-11-27 | done | email and push delivery, filters | unread state, mark all read, click opens the item panel via ?item= |
| S01 Login | 2026-11-27 | partial | Google sign-in, password reset, real session | sign in and sign up, inline errors tied to fields, show/hide password; demo only, no real credentials |
| S02 Onboarding | 2026-11-27 | done | skippable step 1, richer templates | three steps: use case, names, invites; creates a board from a template; stops with a message when the plan's board limit is reached |
| S10 Timeline | 2026-11-27 | partial | drag to resize or move, dependencies, zoom levels, group rows | bars from a new Timeline column type, sorted by start, today marker, keyboard-focusable bars with full text labels |
| S17 Settings | 2026-11-27 | partial | members tab, notification preferences, delete account | profile name, workspace name (admins), light/dark/system theme saved and applied before first paint |
| S18 Billing | 2026-11-27 | partial | real payments, invoices, proration | own plan names and prices, yearly or monthly, seats floor at people already here, confirm dialog, downgrade blocked when over the board limit |
| S19 Forms | 2026-11-27 | partial | file upload, captcha, branding, conditional questions | builder in a dialog (questions, required, pause, copy link) plus the public page with validation, honeypot, thank-you and closed states |
| S07 Column menu | 2026-11-27 | partial | only 6 of 17 column types (status, people, date, timeline, numbers, text) | |
| S13 Integrations (out of scope) | 2026-11-27 | stub | everything | routed placeholders only (S13 is out of scope) |

Harder than expected: the typed-cell edit/popover pattern and keeping popovers unclipped inside a horizontally scrolling table. A single `Popover` primitive now covers every cell. Also hit and fixed three bugs found through screenshots (invalid `font-size` from a shorthand token, a class-name clash between the empty pill and the empty state, and sr-only text widening the page at 390px).

Not done: the "definition of done" items for keyboard-only full flow are verified for status and popovers only; no axe audit yet.

Second pass: found by tests, not by eye: HTML5 drag needs `dataTransfer.setData` for Firefox; popovers inside a scrolling table must be position:fixed; a hidden `<select>` kept taking card height until it was moved out of flow. Kanban lanes extend past the viewport, so a mouse drag to an off-screen lane relies on the browser's edge auto-scroll.

Third pass: added a "Viewing as" switcher in the sidebar so notifications, roles and assignments can be tried from several people's seats. It is demo scaffolding and goes away with real auth. Roles are stored and editable but do not yet restrict editing; `replica-backend` enforces them through row level security.

Fourth pass: a real bug surfaced by the onboarding test. Pages that only call actions (sign in, onboarding, public forms) never subscribed to the store, so they worked on the seed copy and overwrote saved data on their first write. The store now loads saved data when the module starts in the browser. Also changed: storage key bumped to v2 (older saved demo data is discarded), and every new-user path respects the Free plan's 3-board limit, so the seeded workspace is already at its limit until you upgrade in Settings.

Test pass: see `replica/test-plan.md` and `replica/bugs.md`. The ad-hoc scripts used while building are replaced by the Playwright suite in `e2e/` (75 tests). Seven bugs fixed, among them viewers being able to edit and two tabs overwriting each other. Menus are now portalled to the page body.

Backend pass (no live accounts yet): schema, access rules and plan limits are tested on a real Postgres; Stripe webhook, email, rate limit and schemas are tested offline; auth, checkout, portal, invites and account deletion routes are written but not run live. The screens still use the demo data layer until the data swap in `replica/backend.md`. See that file for the keys you need to create.

Reorder pass (2026-11-28): drag to reorder items, groups and columns, with a full keyboard route and screen-reader announcements. Positions are fractional (`lib/order.ts`, 6 unit tests including 200 inserts into one gap), so a move changes one number. Items can also be dropped on another group, an empty group or a collapsed group. Reordering items is switched off while a sort or filter is on (the visible order is then not the real one) and says so. Viewers get no handles. Found in the tests: reading the page straight after a reload shows the sample data for a moment before the saved data loads; that is a demo-data artifact and goes away when the screens read the real database.

Status labels pass (2026-11-28): a label editor in the Status column menu (rename, recolour, add, remove, reorder). Rules live in `lib/labels.ts` and in a new database function `update_status_labels` (migration `20261128000000`), which runs as the caller so row level security decides who may edit; 4 new database tests, two checked by deliberately breaking the function. Removing a label clears it on items and pauses automations that depend on it, and the editor says so before saving. Also fixed BUG-010 (pinned item column on phones).

Group by and saved views pass (2026-11-28): group the table by status (label order), owner (an item with two owners shows under both) or due date (Past, Today, Next 7 days, Later, No date). Grouped groups are read-only containers: you can edit items in them, but not add, move or reorder, and the page says so. Saved views are shared per board and keep search, filters, sort and grouping; viewers can apply but not change them. New table `saved_views` with row level security (2 database tests). Fixed BUG-011 and BUG-012.

Long text pass (2026-11-28): a Long text column type (several lines, 5,000 characters; the grid shows one line, a small editor box opens on click). Added to the item panel and public forms (a multi-line box), and to the database (migration `20261128000200`, 1 test). While building it two problems showed up in the shared pop-up and were fixed for every pop-up: BUG-013 (could open off screen) and BUG-014 (field panels announced as menus).

Workspaces pass (2026-11-28): several workspaces per account (switcher, create, rename, delete with a typed confirmation and honest counts, move a board, links switch workspace). Database: `create_workspace`, `delete_workspace`, a trigger that keeps a board inside its own account, unique names, a limit of 20 (migration `20261128000300`, 3 tests). Building it exposed four bugs in shared parts, fixed for everything: there was no navigation on phones (BUG-015), dialogs opened from the sidebar sat under the page (BUG-016), menus opened from the drawer sat under it (BUG-017), and dialogs moved focus on every keystroke (BUG-018). The sidebar is now a drawer below 900px.

Export pass (2026-11-28): Board menu > Export to CSV (`lib/csv.ts`). One row per item with every column in board order, names instead of ids, subitems listed under their parent, a byte order mark so Excel reads UTF-8, RFC 4180 quoting, and text that starts with = + - or @ made harmless against spreadsheet formula injection. Exports the whole board even when a filter is on. 5 unit tests and 8 browser tests (including reading the downloaded file).

Subitems and search pass (2026-11-28): subitems one level deep (rows, progress badge, panel section, delete cascade, filters keep the parent; counts everywhere count top-level items only) and a search palette (Ctrl/Cmd+K and the sidebar button; boards, items, subitems, text columns; accents ignored; ranked). Database: migrations 20261128000400 (subitems, enforced by trigger) and 20261128000500 (`search_all`, security invoker so access rules apply). Totals: 164 browser tests, 43 unit tests, 35 database tests, all passing.
