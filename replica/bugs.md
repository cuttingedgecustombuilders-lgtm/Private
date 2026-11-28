# Bugs: Weekly Horse

Found by the Playwright suite in `e2e/` and by hand while writing it. Every bug below was reproduced, got a failing test first, was fixed, and keeps its test. Build before the fixes: `2274406`. Browser: Chromium 1440px unless noted.

### BUG-001: Row and column "…" menus close the moment they open
- Severity: S2
- Flow / case: F01, F03 / F03-H1, F03-E1, F01-H1
- Screen: S05
- Steps: 1. Open a board with 6 columns (the table is wider than the window). 2. Click the "…" on a row or a column header.
- Expected: a menu opens next to the button.
- Actual: the browser scrolls the table sideways to reveal the button, the menu treated that scroll as "click away" and closed. The first click did nothing. A second click on the same button worked only because the table was already scrolled.
- Evidence: failing tests F01-H1, F03-H1, F03-E1 ("element was detached from the DOM"); `scroll:tscroll left=106` event logged at open.
- Cause: the popover closed on any scroll outside itself.
- Status: fixed in this commit. Menus now render in a portal on the page body and follow their button while scrolling. The first and last table columns are now sticky, so the actions button is always in view.

### BUG-002: Viewers can edit everything
- Severity: S2 (security rule not enforced)
- Flow / case: F07 / F07-N2, F11-R1..R3
- Screen: S05, S06, S08, S12, S19
- Steps: 1. Switch "Viewing as" to Tess Sorensen (role Viewer). 2. Add an item, change a status, add a column.
- Expected: a viewer can read and filter, nothing else.
- Actual: all edits worked. Roles were stored and shown but never checked.
- Evidence: F07-N2 failed (add-item input enabled).
- Status: fixed in this commit. The data layer refuses every write from viewers and guests (so no screen can skip it), and the screens show plain text instead of editors, disable add and automate controls, and show a "view-only access" banner. The public form is exempt. `replica-backend` must move the same rule into row level security.

### BUG-003: Two tabs overwrite each other
- Severity: S2 (silent data loss)
- Flow / case: F01 / F01-E6
- Steps: 1. Open the same board in two tabs. 2. Add an item in tab A. 3. Look at tab B, then edit anything in tab B.
- Expected: tab B shows the new item; edits in B keep it.
- Actual: tab B never updated, and its next edit saved its old copy over tab A's work.
- Evidence: F01-E6 failed (item never appeared in tab B within 3s).
- Status: fixed in this commit. The store listens to the browser's `storage` event and reloads when another tab saves.

### BUG-004: Accessible names do not include the visible text (26 elements on a board)
- Severity: S3 (WCAG 2.5.3 Label in Name)
- Flow / case: F01 / F01-A1
- Screen: S05
- Actual: buttons showed "Today" or "$1,200" but were named "Due: Nov 27" or "Budget: 1200", so voice-control users saying what they see failed.
- Evidence: axe `label-content-name-mismatch` (26).
- Status: fixed in this commit. Every cell button's name now starts with its visible text, with the column name added in hidden text, for example "In progress, Status".

### BUG-005: Calendar declared a grid with no rows
- Severity: S3
- Flow / case: F05 / F05-A1
- Screen: S09
- Evidence: axe `aria-required-children` (1) and `aria-required-parent` (49).
- Status: fixed in this commit. The month is a labelled group of plain cells.

### BUG-006: Empty owner cell was read as "Assign Assign, Owner"
- Severity: S4
- Screen: S05
- Found while fixing BUG-004. Fixed in this commit (hidden suffix no longer repeats the visible word). Covered by F04-H1.

### BUG-007: A table cell could scroll its own contents sideways
- Severity: S4
- Screen: S05
- Actual: focusing a button inside a cell shifted the cell's text by a few pixels (`scroll:TD left=6`), because cells were `overflow: hidden`.
- Status: fixed in this commit (`overflow: clip`).

Earlier, fixed before this pass (already in `build-log.md`): action-only pages overwrote saved data with the seed copy; hidden `select` inflating kanban cards; textarea font; header overflow at 390px.

## To check (not reproduced, not confirmed)

- Firefox and Safari were not run; only Chromium. HTML5 drag was written with `dataTransfer` for Firefox but is untested there.
- Dragging a kanban card to a lane that starts off screen relies on the browser's edge auto-scroll.
- Real screen reader pass (VoiceOver, NVDA) has not been done; axe only covers the machine-checkable rules.
- Slow network and offline behaviour: nothing is fetched yet (fake data layer), so these apply only after the backend pass.
- Emails, real OAuth, card payments, and daylight-saving date edges need the backend pass first.

## Found and fixed while building drag to reorder (2026-11-28)

Both were caught by the existing tests the moment the new handle went in, before anything shipped.

### BUG-008: Column header content overflowed narrow columns
- Severity: S3
- Screen: S05
- Actual: with the new drag handle, the Date, Owner and Budget headers (120 to 130px wide) were wider than their cells, so the column menu button was pushed under the next column and could not be clicked, most visibly on a column added at the far right.
- Evidence: failing test F03-H1 ("`<th>` intercepts pointer events").
- Status: fixed. The handle now sits on top of the type icon instead of beside it, and long titles are cut with an ellipsis, so header width no longer depends on the title.

### BUG-009: The type icon covered the column drag handle
- Severity: S2 (the handle could not be grabbed with the mouse)
- Screen: S05
- Evidence: failing test F14-H8 ("`<svg>` intercepts pointer events").
- Status: fixed (icon ignores the pointer, handle is above it).

### BUG-010: On a phone the pinned item column left no room to reach the other columns
- Severity: S2 (the "same on every screen" claim)
- Screen: S05
- Steps: open a board at 390px wide and try to open a column menu such as Status.
- Actual: the item column is pinned at 280px, leaving about 60px of a 390px screen; the Status menu sat under the pinned column and could not be clicked (`<th>` intercepts pointer events).
- Evidence: failing test F15-M1.
- Status: fixed. Below 700px wide the item column scrolls with the others. On wider screens it stays pinned.

## Found and fixed while building group by and saved views (2026-11-28)

### BUG-011: A saved view that pointed at a removed label showed an empty board
- Severity: S2
- Steps: save a view that filters on the status "Blocked"; remove that label in the label editor; apply the view.
- Expected: the view opens and shows the items (the dead filter is ignored).
- Actual: the filter kept the removed label's id and hid every item.
- Evidence: failing test F16-V4.
- Status: fixed twice over: applying a view drops labels, sort columns and grouping columns the board no longer has, and the filter itself ignores unknown labels.

### BUG-012: Search, filters, grouping and the open tab carried over from one board to the next
- Severity: S3
- Steps: search for something on one board, then open another board from the sidebar.
- Actual: the second board opened with the first board's search and tab still applied.
- Evidence: found by reading the board page while adding saved views; test F16-E5 locks it in.
- Status: fixed. A different board starts clean.

## Found and fixed while building the long text column (2026-11-28)

### BUG-013: Pop-ups could open partly off the screen
- Severity: S2
- Steps: open the editor of a cell in a column near the right edge of the screen.
- Actual: the panel was placed under its button with no check, so its right side (and the Save button) sat outside the window and could not be reached.
- Evidence: failing test F17-H1 ("element is not stable") and the position measured by hand.
- Status: fixed. Every pop-up is shifted in from the screen edges and flips above its button when there is no room below. Test F17-E4 checks it at the right edge and on a phone.

### BUG-014: Pop-ups holding form fields were announced as menus
- Severity: S3
- Screen: S05 cell editors for long text, date and timeline
- Evidence: axe `aria-required-children`: a menu must contain menu items, not a text box.
- Status: fixed. Panels that hold fields are now dialogs; only lists of choices are menus.

## Found and fixed while building workspaces (2026-11-28)

### BUG-015: There was no navigation at all on a phone
- Severity: S1 for the "same on every screen" promise (a core flow was blocked)
- Screen: every screen inside the app
- Steps: open any board on a screen narrower than 900px and try to reach another board, the inbox or settings.
- Actual: the sidebar was hidden at that width and nothing replaced it, so the only way around was the browser's back button.
- Evidence: found while writing the workspace tests (the workspace switcher lives in the sidebar). Test F18-M1.
- Status: fixed. Below 900px a bar at the top opens the sidebar as a drawer; it closes when you choose something, on Escape (focus goes back to the button) or by tapping outside, and is out of the tab order while closed.

### BUG-016: Dialogs opened from the sidebar sat underneath the page
- Severity: S2
- Steps: on a board, open the workspace menu and choose New workspace or Delete workspace; try to click a button in the dialog.
- Actual: the dialog was drawn inside the sidebar, which is its own layer behind the page content, so page elements (such as the "Add item" input) were on top of it and took the clicks.
- Evidence: failing test F18-H5 ("`<input id=add-g1>` intercepts pointer events").
- Status: fixed. Every dialog is now drawn at the top level of the page.

### BUG-017: Menus opened from the phone drawer were hidden behind it
- Severity: S2
- Evidence: failing test F18-M2 (the workspace menu appeared under the drawer and could not be clicked).
- Status: fixed. Menus now sit above the drawer and dialogs.

### BUG-018: Typing in a dialog moved the keyboard focus around
- Severity: S3 (screen readers announce the jumps)
- Screen: every dialog
- Actual: the dialog re-ran its focus handling on every keystroke, briefly handing focus back to the button that opened it before taking it again.
- Status: fixed. Focus is set once when the dialog opens and returned when it closes.

### BUG-019: Adding the Board menu broke the board header on phones (pushed red, then fixed)
- Severity: S3
- Screen: board header at 390px
- Actual: the always-visible Board menu button made the header overflow and added a second status region; 7 browser tests failed in the commit that introduced it.
- Status: fixed. Button labels hide at 600px and below, tests scope their locators. Lesson: run the whole suite before pushing, not just the new tests.

### BUG-020: A stale server hid the new build from the test run
- Severity: S4 (test tooling)
- Actual: `reuseExistingServer` let Playwright test an old build still running on port 3100, so a full run took 25 minutes and mostly timed out.
- Status: worked around by stopping the old server before each full run.
