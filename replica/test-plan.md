# Test plan: Weekly Horse

Build: `2274406` plus fixes in this pass. Date: 2026-11-27. Env: local production build, seed data, Chromium. Every test gets a fresh browser, so it starts from the seed.
Run it: `npx playwright test` (starts `next start` on port 3100). Every test also fails on console errors, page errors and any 5xx response.

Result key: pass = passes now. A case marked "was bug" failed first and links to `bugs.md`.

| case | flow | type | what is checked | auto | result |
| --- | --- | --- | --- | --- | --- |
| F01-H1 | create and add work | happy | add item, rename it, delete it | e2e | pass (was BUG-001) |
| F01-H2 | | happy | add a group, collapse it | e2e | pass |
| F01-E1 | | edge | blank name is ignored | e2e | pass |
| F01-E2 | | edge | renaming to blank keeps the old name | e2e | pass |
| F01-E3 | | edge | 200 character, emoji and accented names, no page overflow | e2e | pass |
| F01-E4 | | edge | markup in a name shows as text, nothing runs | e2e | pass |
| F01-E5 | | edge | refresh keeps the work | e2e | pass |
| F01-E6 | | edge | two tabs stay in sync | e2e | pass (was BUG-003) |
| F01-E7 | | edge | double Enter adds one item | e2e | pass |
| F01-E8 | | edge | unknown board shows a way home | e2e | pass |
| F01-N1 | | negative | Free plan stops the 4th board with an upgrade link | e2e | pass |
| F01-A1/A2 | | a11y | axe on board and home | e2e | pass (was BUG-004) |
| F02-H1 | update status | happy | change from the menu | e2e | pass |
| F02-E1 | | edge | keyboard only, Esc closes | e2e | pass |
| F02-E2 | | edge | clearing shows the empty pill | e2e | pass |
| F02-E3 | | edge | numbers reject letters, format valid input | e2e | pass |
| F02-E4 | | edge | Esc cancels a text edit | e2e | pass |
| F03-H1 | add a column | happy | add and rename | e2e | pass (was BUG-001) |
| F03-E1 | | edge | delete column removes values, views still render | e2e | pass (was BUG-001) |
| F04-H1 | assign and notify | happy | assignee sees it in their inbox | e2e | pass |
| F04-E1 | | edge | assigning yourself does not notify you | e2e | pass |
| F04-E2 | | edge | @mention notifies the person | e2e | pass |
| F05-H1 | switch view | happy | table, board, calendar, timeline show the same items | e2e | pass |
| F05-E1 | | edge | filter with no match, clear all | e2e | pass |
| F05-E2 | | edge | keyboard move on kanban is announced | e2e | pass |
| F05-A1 | | a11y | axe on kanban, calendar, timeline | e2e | pass (was BUG-005) |
| F06-H1 | automations | happy | rule fires and notifies | e2e | pass |
| F06-E1 | | edge | self-triggering rule refused | e2e | pass |
| F06-E2 | | edge | paused rule does not run | e2e | pass |
| F06-E3 | | edge | dialog traps focus and returns it | e2e | pass |
| F07-H1 | sharing | happy | invite shows as pending | e2e | pass |
| F07-E1 | | edge | bad and duplicate email (case-insensitive) | e2e | pass |
| F07-N1 | | negative | viewer cannot invite or change roles | e2e | pass |
| F07-N2 | | negative | viewer cannot edit | e2e | pass (was BUG-002) |
| F08-H1 | forms | happy | public answer becomes an item | e2e | pass |
| F08-E1 | | edge | required question blocks empty send | e2e | pass |
| F08-E2 | | edge | unknown form link | e2e | pass |
| F08-E3 | | edge | paused form shows closed message | e2e | pass |
| F08-E4 | | edge | bot-filled hidden field creates nothing | e2e | pass |
| F09-H1 | dashboard | happy | totals match the seed | e2e | pass |
| F09-E1 | | edge | empty board shows empty state | e2e | pass |
| F09-A1 | | a11y | axe on 7 more screens | e2e | pass |
| F10-H1..H5 | accounts, billing, settings, timeline | happy | sign in, sign up + onboarding, upgrade, settings + theme, timeline range | e2e | pass |
| F10-N1..N3 | | negative | field errors, board limit in onboarding, non-admin cannot change plan | e2e | pass |
| F10-E1..E3 | | edge | duplicate sign up, seat floor, timeline bar keyboard and focus return | e2e | pass |
| F11-M1/M2 | mobile | edge | no sideways page scroll at 390px on 9 pages, 3 views and the share dialog | e2e | pass |
| F11-R1..R3 | read-only roles | negative | viewer cannot change cells, columns, groups, kanban, automations, posts or boards; can still read | e2e | pass (was BUG-002) |
| F12-A1/A2 | dark theme | a11y | axe incl. colour contrast on 7 pages and 3 views | e2e | pass |

Not automated (see "to check" in `bugs.md`): other browsers, real screen readers, offline, emails, OAuth, payments, daylight saving.
