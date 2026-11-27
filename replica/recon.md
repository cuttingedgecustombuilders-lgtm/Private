# Recon map: monday.com (web)

Product name: Weekly Horse
Scope: Work Management core loop: workspaces, boards, groups, items, columns, board views, automations, basic dashboards, sharing. Not CRM, dev, service, or AI features.
For: Assumed: a niche/own-business product. **Confirm with the user.**
Date: 2026-11-27

> **Evidence caveat.** monday.com and support.monday.com are blocked by this session's network proxy (403), so no page could be read directly and no screenshots exist in `screens/`. This map is built from web-search result summaries (URLs below) plus general knowledge of the product. Everything not backed by a listed source is marked *unverified*. Before `/replica-build`, verify against the help center, ideally with the user's own account and screenshots.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | help: column types | https://support.monday.com/hc/en-us/articles/115005310285 | not fetched, only search-listed |
| 2 | help: basics of a board | https://support.monday.com/hc/en-us/articles/115005317249 | not fetched |
| 3 | help: basics of columns | https://support.monday.com/hc/en-us/articles/115005466609 | not fetched |
| 4 | help: plans and pricing | https://support.monday.com/hc/en-us/articles/4405633151634 | not fetched; plan structure from search summary |
| 5 | public API: column types | https://developer.monday.com/api-reference/reference/column-types-reference | not fetched; best source for the data model, fetch next |
| 6 | pricing page | https://monday.com/pricing | not fetched |
| 7 | feature overview | https://monday.com/projects/features | not fetched |
| 8 | third-party review | https://www.zapier.com/blog/monday-com-features | summary only |

## Core loop

A team tracks work as items (rows) on a customizable board, updates typed columns such as status, owner and date, views the same data as table, kanban, calendar or timeline, and lets automations handle the repetitive updates.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Sign up / login | /auth | account access | email form, SSO buttons | unverified |
| S02 | Onboarding | after signup | pick use case, seed first board | template picker, invite step | unverified |
| S03 | Home / workspace dashboard | after login | recent boards, favorites | board list, sidebar | empty, filled |
| S04 | Sidebar / workspace switcher | persistent | navigate workspaces, folders, boards | tree, search, add board | all |
| S05 | Board, table view | /boards/:id | main surface: groups, items, columns | group header, item row, cells, add item, column header menu | empty, filled, loading, long content |
| S06 | Item detail panel | click item | updates feed, files, subitems, activity log | rich text updates, @mentions, file upload | empty, filled |
| S07 | Column center (add column) | + on header | pick column type | type grid, search | n/a |
| S08 | Board, kanban view | view tab | cards grouped by a status column | lanes, drag cards | empty, filled |
| S09 | Board, calendar view | view tab | items by date column | month/week grid | empty, filled |
| S10 | Board, timeline/Gantt view | view tab | items on timeline, dependencies | bars, drag resize | empty, filled |
| S11 | Board filter / sort / group-by bar | board toolbar | slice the data | filter builder, person filter | active, none |
| S12 | Automations center | board toolbar | recipes: trigger, condition, action | recipe sentence builder, templates | empty, filled |
| S13 | Integrations center | board toolbar | connect external apps | catalog | skip scope, see Out of scope |
| S14 | Dashboard | /dashboards/:id | widgets across boards | chart, numbers, battery widgets | empty, filled |
| S15 | Board share / permissions | share button | invite members, guests, set roles | invite modal, role select | n/a |
| S16 | Notifications / inbox | bell | mentions, assignments | list, mark read | empty, filled |
| S17 | Account / admin settings | avatar menu | profile, members, billing | forms, tables | n/a |
| S18 | Pricing / billing | settings | plan choice | plan cards, seat count | n/a |
| S19 | WorkForm (public intake form) | public link | submit becomes a new item | question types | empty, filled, error, success |

States marked *unverified* are from general knowledge. Mobile width is untouched; the original has native apps, so treat the mobile web layout as a separate pass.

## Flows

```
F01 Create a board and add work
    S03 home -> S04 add board -> S05 empty board -> add group -> add items
    happy path clicks: ~5, unverified
    edge: duplicate board name, free-plan board limit (3 per pricing summary)

F02 Update an item's status
    S05 -> click status cell -> pick label -> row colour/cell updates
    happy path clicks: 2
    edge: custom labels, no permission, two people edit at once

F03 Add a column
    S05 -> + header -> S07 pick type -> configure -> cells editable
    edge: type change losing data, hidden columns

F04 Assign work and notify
    S05 -> people cell -> pick user -> S16 recipient sees notification
    edge: guest with limited access, @mention in S06

F05 Switch view
    S05 table -> view tab -> S08/S09/S10 -> same data, drag changes it back in S05

F06 Set up an automation
    S12 -> pick recipe "when status changes to X, notify Y" -> fill blanks -> activate
    edge: loop prevention, action quota per plan

F07 Share a board with a teammate / guest
    S15 -> enter email -> choose role -> invite email -> accept
    edge: guest access gated to paid plans (per search summary)

F08 Collect work through a form
    S19 public form -> submit -> new item in S05
    edge: required fields, spam, file upload

F09 Build a dashboard
    S14 -> add widget -> pick boards -> chart/numbers
    edge: multi-board source, permission filtering
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Button | primary, secondary, ghost, danger | default, hover, focus, disabled, loading | all |
| Board table (virtualized rows) | grouped, collapsed groups | loading, empty, filled | S05 |
| Group header | colour-coded, collapsible, rename | collapsed, expanded | S05 |
| Cell: Status | label list, custom colours | empty, set | S05, S08 |
| Cell: People | single, multi, avatars stack | empty, set | S05 |
| Cell: Date / Timeline (range) | single, range, with time | empty, set, overdue | S05, S09, S10 |
| Cell: Text, Long text, Numbers, Checkbox, Dropdown, Link, Email, Phone, Rating, Files | per type | empty, set, error | S05 |
| Cell: Formula, Mirror, Connect boards | read-only derived | loading | S05 |
| Column header menu | rename, sort, filter, hide, delete | open | S05 |
| Item side panel | updates, files, activity | tabs | S06 |
| Modal / popover / dropdown | | | all |
| Kanban card, calendar event chip, timeline bar | draggable | dragging | S08-S10 |
| Filter builder | add rule, person quick filter | | S11 |
| Toast | success, error, undo | | all |
| Avatar + presence | | | S05, S06 |
| Sidebar tree | workspace, folder, board | active, drag | S04 |

## Inferred data model

```
Account       id, name, plan, seat_count
              evidence: S17, S18, plans article   confidence: medium
User          id, account_id, email, name, role (admin|member|viewer|guest)
              evidence: S15, plans article        confidence: medium
Workspace     id, account_id, name, kind (open|closed)
              evidence: S04                        confidence: medium (unverified)
Folder        id, workspace_id, parent_id, name   confidence: guess
Board         id, workspace_id, folder_id, name, kind, view_settings (json)
              evidence: S04, S05, board basics article   confidence: high
Group         id, board_id, title, color, position, collapsed
              evidence: S05                        confidence: high
Item          id, board_id, group_id, name, position, created_by, created_at
              evidence: S05, S06                   confidence: high
Subitem       id, parent_item_id, name, (own columns)   confidence: medium
Column        id, board_id, type, title, settings (json: labels, formats), position
              evidence: column types reference; ~30 types in API per community post   confidence: high
CellValue     item_id, column_id, value (json typed per column type)
              evidence: API column-types reference  confidence: high
Update        id, item_id, author_id, body, created_at, parent_id (replies)
              evidence: S06                        confidence: medium
Activity      id, board_id, item_id, user_id, action, before, after, at   confidence: medium
View          id, board_id, type (table|kanban|calendar|timeline|chart|form|workload), config (json)
              evidence: feature summaries          confidence: high
Automation    id, board_id, trigger (json), conditions (json), actions (json), enabled, runs_this_month
              evidence: S12, enterprise action quota in pricing summary   confidence: medium
Dashboard     id, name, widgets[] (type, boards[], config)   confidence: medium
Notification  id, user_id, kind, item_id, read_at           confidence: medium
Form          id, board_id, questions[], public_slug         confidence: medium
```

Relationships: Account 1-n User, Account 1-n Workspace, Workspace 1-n Board, Board 1-n Group, Group 1-n Item, Board 1-n Column, Item 1-n CellValue (one per column), Item 1-n Update, Item 1-n Subitem, Board 1-n View, Board 1-n Automation, Dashboard n-n Board, Board 1-n Form.

## Feature matrix

See `features.csv`.

## Out of scope (cannot or should not be cloned)

- Integrations marketplace and partner apps, the app framework and its ecosystem.
- Their logo, name, colours, icons, illustrations, template library copy and AI features.
- Enterprise governance (SSO/SAML, audit exports, data residency) at first pass.
- Native mobile apps.
- monday CRM, dev, service and campaigns products.
- The network of existing users and their data.

## Size

Screens 19, flows 9, entities ~16. Hard parts: (1) the typed-column engine with a JSON cell value per type, (2) a virtualized, editable, drag-and-drop grid, (3) realtime multi-user editing, (4) the automation engine (trigger, condition, action with loop protection), (5) multiple views over the same data. Size: **L** (a quarter) for this slice; **XL** if the whole product is intended.
