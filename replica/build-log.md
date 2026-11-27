# Build log: Weekly Horse

Stack deviation from architecture.md: plain CSS driven by the design tokens instead of Tailwind. Same token names, same rule (no raw colour values in components). Revisit if Tailwind is wanted before more screens land.
Data layer: in-memory store with localStorage persistence (`lib/store.ts`). Async functions are named and shaped like the planned server actions, so replica-backend swaps them without touching screens.

| ID | date | status | missing | notes |
| --- | --- | --- | --- | --- |
| shell | 2026-11-27 | done | search (disabled), real auth | all 19 screens routed; sidebar, home, token wiring, seed data |
| S03 Home | 2026-11-27 | done | recent/favourite sections | board cards, empty state |
| S04 Sidebar | 2026-11-27 | partial | folders, drag, workspace switcher, collapse to 60px | create board inline |
| S05 Board table | 2026-11-27 | partial | drag reorder, column reorder, custom status labels, loading skeleton, row selection and bulk actions, density setting | popovers use fixed positioning because the table scrolls; every cell edits by click or keyboard (Enter opens, Esc closes) |
| S06 Item panel | 2026-11-27 | done | rich text, file uploads, subitems, resize, deep link | updates feed with @Name mentions (parsed and highlighted), activity tab, all cells editable, focus returns on close |
| S08 Kanban view | 2026-11-27 | done | lane reorder, lane colours editable, WIP limits | HTML5 drag plus a keyboard "move to" select with a live-region announcement |
| S09 Calendar view | 2026-11-27 | done | week view, drag to reschedule, multi-day ranges, only first date column | month grid, +N more, items without a date are counted |
| S11 Filter / sort bar | 2026-11-27 | partial | group-by, saved views, per-person quick filter avatars, filter on more column types | status, person, search, sort; state is per page visit, not saved |
| S12 Automations | 2026-11-27 | partial | conditions, date triggers, more actions, per-run history | recipe builder in a dialog; engine lives in the data layer with a depth-5 loop guard; recipes that retrigger themselves are refused at creation |
| S14 Dashboard | 2026-11-27 | partial | user-built widgets, saved layouts, line charts over time | charts are single-series bars in the accent colour with every row labelled; a multi-colour status palette failed the dataviz CVD check, so status identity rides on the row labels |
| S15 Share | 2026-11-27 | partial | board-level sharing, real email, role enforcement | admin-only invites, pending state, duplicate and format errors, guests locked on Free plan |
| S16 Inbox | 2026-11-27 | done | email and push delivery, filters | unread state, mark all read, click opens the item panel via ?item= |
| S07 Column menu | 2026-11-27 | partial | only 5 of 17 column types (status, people, date, numbers, text) | |
| S01 Login, S02 Onboarding, S10 Timeline, S13 Integrations (out of scope), S17 Settings, S18 Billing, S19 Forms | 2026-11-27 | stub | everything | routed placeholders only (S13 is out of scope) |

Harder than expected: the typed-cell edit/popover pattern and keeping popovers unclipped inside a horizontally scrolling table. A single `Popover` primitive now covers every cell. Also hit and fixed three bugs found through screenshots (invalid `font-size` from a shorthand token, a class-name clash between the empty pill and the empty state, and sr-only text widening the page at 390px).

Not done: the "definition of done" items for keyboard-only full flow are verified for status and popovers only; no axe audit yet.

Second pass: found by tests, not by eye: HTML5 drag needs `dataTransfer.setData` for Firefox; popovers inside a scrolling table must be position:fixed; a hidden `<select>` kept taking card height until it was moved out of flow. Kanban lanes extend past the viewport, so a mouse drag to an off-screen lane relies on the browser's edge auto-scroll.

Third pass: added a "Viewing as" switcher in the sidebar so notifications, roles and assignments can be tried from several people's seats. It is demo scaffolding and goes away with real auth. Roles are stored and editable but do not yet restrict editing; `replica-backend` enforces them through row level security.
