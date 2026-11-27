# Build log: Weekly Horse

Stack deviation from architecture.md: plain CSS driven by the design tokens instead of Tailwind. Same token names, same rule (no raw colour values in components). Revisit if Tailwind is wanted before more screens land.
Data layer: in-memory store with localStorage persistence (`lib/store.ts`). Async functions are named and shaped like the planned server actions, so replica-backend swaps them without touching screens.

| ID | date | status | missing | notes |
| --- | --- | --- | --- | --- |
| shell | 2026-11-27 | done | search (disabled), real auth | all 19 screens routed; sidebar, home, token wiring, seed data |
| S03 Home | 2026-11-27 | done | recent/favourite sections | board cards, empty state |
| S04 Sidebar | 2026-11-27 | partial | folders, drag, workspace switcher, collapse to 60px | create board inline |
| S05 Board table | 2026-11-27 | partial | drag reorder, filter/sort/group bar (S11), column reorder, custom status labels, loading skeleton, row selection and bulk actions, density setting | popovers use fixed positioning because the table scrolls; every cell edits by click or keyboard (Enter opens, Esc closes) |
| S07 Column menu | 2026-11-27 | partial | only 5 of 17 column types (status, people, date, numbers, text) | |
| S01 Login, S02 Onboarding, S06 Item panel, S08-S10 Views, S11 Filters, S12 Automations, S13 Integrations, S14 Dashboard, S15 Share, S16 Inbox, S17 Settings, S18 Billing, S19 Forms | 2026-11-27 | stub | everything | routed placeholders only (S13 is out of scope) |

Harder than expected: the typed-cell edit/popover pattern and keeping popovers unclipped inside a horizontally scrolling table. A single `Popover` primitive now covers every cell. Also hit and fixed three bugs found through screenshots (invalid `font-size` from a shorthand token, a class-name clash between the empty pill and the empty state, and sr-only text widening the page at 390px).

Not done: the "definition of done" items for keyboard-only full flow are verified for status and popovers only; no axe audit yet.
