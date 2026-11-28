# Components: Weekly Horse design system

Original system. Nothing here is taken from monday.com: no logo, icons, illustrations, copy, fonts or brand colour. Icons: Lucide (ISC). Fonts: Geist and Geist Mono (SIL OFL), with Inter and system fallbacks. The deep-teal accent is the Weekly Horse brand colour (see replica/brand.md).

## Principles (the part that makes it better, not just different)

1. **Quiet chrome, loud data.** Neutrals are warm paper and ink; colour is spent only on state (status labels, due dates, focus). A board with 200 items should read as calm, not as a paint swatch.
2. **Tinted pills, not flooded cells.** Status is a soft-tinted pill with a leading dot and text, so meaning never depends on colour alone. Every pair passes AA (min 6.1:1).
3. **Density is a setting.** Row height 28 / 36 / 44 (compact, default, comfortable) from one token.
4. **Depth by hairline, then shadow.** 1px borders define structure; shadow only lifts things that float (popovers, drag, modals).
5. **Motion is fast and purposeful.** 100/180/320ms, one ease. Everything respects `prefers-reduced-motion`.
6. **Light and dark are first-class**, same role names, each verified for contrast.
7. **Keyboard first.** Every cell is reachable with arrows, Enter edits, Esc cancels. Visible 2px focus ring in `focus-ring` with a 2px offset.

## Foundations

- Type: `2xs 11`, `xs 12`, `sm 13`, `base 14` (UI default), `md 16`, `lg 20`, `xl 28`, `display 44`, with negative tracking as size grows. Tabular figures on every number cell (`font-variant-numeric: tabular-nums`).
- Space: 0, 2, 4, 8, 12, 16, 20, 24, 32, 48, 64 (4px base).
- Radius: xs 4 (cells), sm 6 (inputs inside cells), md 8 (buttons, inputs), lg 12 (cards, popovers), xl 16 (modals), pill.
- Layout: sidebar 248 (60 collapsed), header 52, toolbar 44, content max 1680.

## Components

```
Button
  variants  primary (accent), secondary (surface + border-strong), ghost, danger, link
  sizes     sm 28, md 36, lg 44
  states    default, hover (accent-hover / surface-hover), active (translateY 1px), focus-visible (2px ring), disabled (45% + not-allowed), loading (spinner replaces icon, label kept, aria-busy)
  tokens    radius md, text base/500, icon 16 (Lucide, 1.75 stroke)
  a11y      real <button>, icon-only needs aria-label, loading keeps label for screen readers
  used on   all

IconButton
  sizes     28, 36; radius md; tooltip on hover and focus after 400ms
  a11y      aria-label required

Input / Textarea / Select
  states    default, hover (border-strong), focus (border accent + ring), error (danger border + message), disabled, read-only
  tokens    border-input (>=3:1), radius md, height 36, text base
  a11y      visible <label>, aria-describedby for help/error, never placeholder-as-label
  used on   S01, S02, S15, S17, S19

Checkbox / Switch / Radio
  size 16 / 36x20 / 16, radius xs, checked uses accent with on-accent mark, indeterminate for bulk select
  a11y native inputs styled, 24px hit area minimum

Board table (S05)
  structure sticky header row, sticky first column (item name), group sections, footer row for aggregates
  row       height from layout.row tokens, hairline separators, hover surface-hover, selected accent-soft + 2px accent left bar
  cells     edit on Enter / double-click, Esc cancels, Tab/arrows move, paste fills many cells
  group     header with colour dot (sage/amber/sky/violet/rose/teal/coral/slate), count, collapse chevron, inline rename
  states    empty (illustrated with own artwork + one clear action), loading (shimmer rows, 8 rows, no spinner), filled, error (inline retry), long content (truncate with title attr; wrap in side panel), drag (raised shadow + insertion line)
  a11y      role=grid, aria-rowindex/colindex, roving tabindex, live region announces changes
  perf      virtualized rows, 60 fps scroll target at 5,000 rows

Cell: Status        tinted pill with dot, label-* tokens, popover to pick or edit labels, "empty" is a dashed outline pill
Cell: People        overlapping 24px avatars (max 3 + count), popover with search
Cell: Date          'Mar 4', overdue uses danger text + icon, today uses accent-text; native-feeling picker
Cell: Timeline      range bar inside cell tinted by group colour
Cell: Number        right-aligned, tabular-nums, optional unit prefix/suffix
Cell: Text/Link/Email/Phone, Checkbox, Dropdown, Rating, Files    one spec each, same focus and edit rules
Cell: Formula/Mirror/Connect   read-only, subtle sunken background, lock icon in header

Column header     title, type icon, drag handle on hover, menu (rename, sort, filter, hide, delete)
Toolbar           view tabs (underline indicator slides), search, filter, sort, group, density, share; 44px
Filter builder    popover; rule rows (column, operator, value); quick person filter avatars

Item panel (S06)  right drawer 480-720 resizable, tabs Updates / Files / Activity, rich editor with @mentions
Kanban card       surface, radius lg, hairline border, shadow on drag only; title, status pill, avatars, date
Calendar chip     tinted by status, 22px, truncates, opens panel
Timeline bar      radius sm, tinted, drag handles on both ends, dependency arrows in border-strong

Sidebar           surface-sunken background, tree (workspace > folder > board), active item accent-soft + accent-text, collapsible to 60, ⌘K search at top
Command palette   ⌘K, modal, fuzzy search boards/items/actions, arrows + Enter
Popover / Menu / Tooltip   radius lg, shadow pop, enter 120ms fade+4px rise, focus trapped for menus, Esc closes
Modal             radius xl, scrim 40% ink, focus trap, returns focus, Esc closes
Toast             bottom-center, 4s, undo action, role=status; errors stay until dismissed
Avatar            24/32/40, initials fallback on label-* tints, presence dot
Badge / Count     pill, text 2xs/600
Empty state       own illustration (geometric, single-line, ink + accent), headline, one sentence, one primary action
Skeleton          shimmer 1.4s linear, disabled under reduced motion
Banner            info / warning / danger soft backgrounds with matching text pairs
```

## Assets we make ourselves

- Illustrations: simple geometric line art in ink with one accent stroke. Commission or draw; none traced.
- Logo: a temporary mark (dark square, teal dot) stands in until the logo in replica/brand.md is made. It must be replaced before launch.
- Icons: Lucide only.

## Status label set (8 roles, light and dark)

sage, amber, coral, sky, violet, rose, slate, teal. Each is `label-<name>-bg` and `label-<name>-fg`. Contrast: 6.14 to 7.65:1 light; dark verified, 0 failures.
