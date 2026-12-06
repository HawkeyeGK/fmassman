# UI Design

How the pages currently look and behave. This is design, not business rules: it records choices
already made and why, and any of it can change when the owner agrees. A difference between this
document and the code is not a bug. Behavior that must not change by accident is in
docs/BUSINESS-RULES.md. Change this document in the same pull request as the page.

## 1. Pages

The step 1 inventory was agreed with the owner on 2026-11-29: every recommendation accepted.

| Page | Route | From FM26 | Notes |
|---|---|---|---|
| Roster | `/` | Home | The current save's name in the header. Status filter (Roster, Released, Scouted, Scouted Cuts; starts on Roster and Scouted) plus tag filter, its pills in the tag colours (section 2). Columns: Name with a position group badge, Tags (the player's unarchived tags as small pills filled with their colours, in display order; sorts by the first of them, untagged players last either way), Age, Personality, Playing time (with a Loan badge), Value (the range, one amount or Not for Sale, sorted by the top of the range), Salary per year, Expires, the eight derived attributes and TA (starting Spd, ATH, TA; owner, 2026-12-05), Best in and Best out (the chosen tactic's roles; BUSINESS-RULES section 4), where a best of all roles is marked as not one of the tactic's roles. A Tactic dropdown (No tactic, then each tactic) sits above the table beside the filters and is remembered in this browser (owner, 2026-12-06). Sorted by last name; every player on one page; name search, and a column chooser remembered in the browser. A score built on ranges or unknowns shows "±" (section 2). (Owner, 2026-12-03.) The status filter, tag filter and sort are remembered per save in this browser; the name search is remembered per save until the page is reloaded. A remembered tag that has since been archived or deleted is dropped (owner, 2026-12-05). |
| Role Matrix | `/matrix` | In Possession, Out Possession, Goalkeepers | One page with an In / Out / Goalkeepers switch. Filters: role category (columns), position group (players), status, tags (pills in the tag colours), a Tactic dropdown (No tactic, then each tactic; remembered in this browser) and a "My roles" toggle that shows only the chosen tactic's roles. The toggle starts on when the chosen tactic has any role; with none it is off and points to the Tactics page. The Tactic dropdown replaces My roles in a later change (owner, 2026-12-06). Goalkeepers mode shows goalkeepers × goalkeeper roles for both phases. The category filter ("Roles") picks the columns and the position group filter ("Players") picks the rows, independently; both start on All and are hidden in Goalkeepers mode. Name search and a pinned player column, no column chooser. Sorted by last name; any role column sorts high to low first. (Owner, 2026-12-03.) The status filter, tag filter, In / Out / Goalkeepers switch, role category, player group, My roles and sort order are remembered per save in this browser, apart from the Roster's; the name search is remembered per save until the page is reloaded. Each view (switch, role category and My roles) keeps its own sort order, and a sort on a column the view no longer has falls back to name. A remembered tag that has since been archived or deleted is dropped. My roles is still off while the chosen tactic has no role (owner, 2026-12-05). |
| Role Pairs | `/role-pairs` | Role Pairs | "Best fit" picks a position group instead of a hand-set badge. Status and tag filters added, the tag pills in the tag colours. Goalkeepers are left out unless goalkeeper roles are picked. One row of controls: Best fit for (a position group), In possession and Out of possession role dropdowns grouped by category, Clear, a Tactic dropdown (No tactic, then each tactic; remembered in this browser) and My roles (starts on when the chosen tactic has any role; its roles listed first; the dropdown replaces My roles in a later change, owner, 2026-12-06). Picking a goalkeeper role limits the other dropdown to goalkeeper roles, and the reverse; picking a role by hand leaves Best fit. Best fit runs again whenever the group, the filters or My roles change; with My roles on it tries each phase's roles in the chosen tactic, or all of that phase's roles if it has none (owner, 2026-12-03). Table: Player, the in role, the out role and Average (the mean of the two), each with "±", sorted by Average high first; name search, no column chooser. (Owner, 2026-12-03.) |
| Player Details | `/player/:uniqueId` | Player Details + Player Editor | Every edit is made where the data is shown and saved at once, the controls greyed out while saving, with "Saving…" in the title row and a failed save shown as an error line under it (owner, 2026-12-06). Title row: the name with the position pill in the status colour, the player's tags as pills in the tag colours (an archived tag the player still has is grey, with no colour, and marked (archived); owner, 2026-12-05), a small + Tags button, the data's in-game date and source, then ‹ Previous and Next › with a counter at the right end, then a … button whose menu holds Delete player. + Tags opens a checklist of every unarchived tag (colour dot, name, checkbox) plus any archived tag the player still has, with a search box when there are more than eight; a tick is saved at once. Escape or a click outside closes the popover and the menu. Delete asks first, removes the player, their attribute history and their cards on boards in one batch, and returns to the Roster (owner, 2026-12-03). A change to Released or Scouted Cuts takes the player's cards off every board in the same batch (FM27-DESIGN section 12). Header card: one row of six columns that wraps onto further rows in a narrower window (all six need about 1100px): Profile (age, born, height, personality, playing time with Loan, Left foot and Right foot selects: Not set, or one of the game's six levels, Very Weak to Very Strong, stored as 1 to 6); Position (positions, Best Pos, a Group select and a Colour select) with Contract under it (a Status select, expires, amber within a year; salary; value); Technical (set pieces included), Mental and Physical for outfield players, or Goalkeeping (with First Touch and Passing), Mental and Physical for goalkeepers; and Ratings, styled like an attribute section (the eight derived attributes, Athleticism directly below Speed, and TA). The Group select offers Automatic (from Best Pos), which clears the owner's override, then the ten groups; picking any group marks it as the owner's. The Colour select offers Automatic or one of the 17 combos. The selects are as tall as a plain row (owner, 2026-12-06). The Best in / Best out block is gone; the role list sits directly under the card. Roles: an In / Out of possession switch, with a Tactic dropdown (No tactic, then each tactic; remembered in this browser; owner, 2026-12-06) beside it, above a grid with one column per role category, in category order, headed by the category name (goalkeepers see only the goalkeeper roles, so one column). The columns are not sortable. Within a column the roles run best score first, by name among equal scores, so row one holds the best role of every category as in FM26 (owner, 2026-12-06); a missing cell shows a dash. Each cell shows the score above the role name, coloured on the heatmap scale, with the range or "±" as elsewhere; ranges and unknowns order by the calculated score. The cells are compact (role names wrap) and the grid scrolls sideways in a window narrower than 992px. Roles of the chosen tactic carry a ★ before the name, with a line above the grid explaining it. A player not in the current save shows "not found in this save" and links to Saves. The title row has ‹ Previous and Next › pills with a counter such as "12 of 40". They step through the players as the Roster would show them, by the save's remembered filters, sort and name search (the starting choices if none), however the page was opened. The current player stays in the list at their sorted place even when the filters or search leave them out. Each pill is disabled at its end; the list does not wrap (owner, 2026-12-05). Attribute history (issue #44) as a later step. No screenshot refresh. |
| Import | `/import` | Player Upload | CSV import (FM27-DESIGN section 4). The preview marks players whose stored data is newer than the import as Older, and lists a group choice for a `Best Pos` with no group. No tag starts ticked (owner, 2026-12-03). Choosing or dropping a file only selects it; Preview needs a file and the in-game date. The Import button and counts line sit beside Preview, and Import is enabled only while a preview is shown. Changing the date, tags or a group choice updates the preview at once; choosing another file clears it until Preview is pressed. Preview is disabled once the chosen file has been previewed (owner, 2026-12-05). |
| Saves | `/saves` | new | Create, rename and switch saves. Reached from the current save's name in the header, not the nav, because saves change rarely (owner, 2026-12-02). |
| Tags | `/tags` | Tags | Tags of the current save. Colour, Default, Archived and order. An archived tag stays on its players but is not offered when tagging, filtering or importing. The Rostered switch is removed, because status replaces it (owner, 2026-12-01). One table with up/down order, a colour dot and the name, Default and Archived ticks, and Delete; every change saved at once. The dot opens a row of swatches, one per palette colour; any tag, archived or not, can be given one (owner, 2026-12-05). Archiving turns Default off. Delete asks first, and when players have the tag it says how many and offers Archive instead (owner, 2026-12-02). |
| Player Tags | `/tag-assignments` | Player Tags | Players × tag checkboxes, plus the position group override. Columns: Name with the group badge, Position group (Automatic from Best Pos, then the ten groups, as on Player Details), then one tick column per tag in display order. An archived tag gets a column, marked (archived), only while some player has it, and its tick shows only on those players' rows, so it can be removed but not added. Status and tag filters (tag pills in the tag colours; column headings are not coloured), with the tag filter starting on none so every player shows while tagging; name search; sorted by last name; a tag column sorts ticked players first. No column chooser and no bulk action. Each change is saved at once, and only that player's row is greyed out while it saves; a failed save stays listed above the table until dismissed (owner, 2026-12-03). |
| Tactics | `/tactics` | new | Named tactics, shared by every save (owner, 2026-12-06). A New tactic box with Add; the tactics as a list at the left in creation order; the selected tactic at the right with its name (edited in place), Duplicate and Delete (asks first, says pages that had it chosen go back to No tactic), and two checklists side by side, In possession and Out of possession, each grouped by role category with the goalkeeper roles last, each tick saved at once. No default tactic. |
| Roles | `/roles` | Roles | An In / Out of possession / Goalkeepers switch, the role list beside a weights editor, and every change saved at once. No preferred ticks: tactics hold the preferred roles (owner, 2026-12-06). Reset asks first, loads the baseline `roles.json` that ships with the app, and does not change tactics. If the stored roles fail the check, the page offers Reset to repair them (owner, 2026-12-02). |
| Boards | `/boards`, `/boards/:boardId` | Miro, Miro Callback | Replaced by Squad Boards built into the app (FM27-DESIGN section 12). No Miro connection. The save's boards as pill tabs with + New board; Rename (inline), move left and right, and Delete (asks first, with the card and heading counts) act on the open board, beside Snap to grid. Next to Snap to grid: the Tactic dropdown (No tactic, then each tactic; saved on the board, so it is the same in every browser; a deleted tactic shows as No tactic; greyed while saving or while the tactics load) and a switch of three pills, Both, In possession and Out of possession (remembered per board in this browser; a board with nothing remembered shows Both). A new board starts on No tactic and Both (owner, 2026-12-06). `/boards` opens the first board. (Owner, 2026-12-04.) Beside the board, a list of the Roster and Scouted players not on it, with status filters, a tag filter and name search. The tags chosen there are remembered per board in this browser; a board with nothing remembered starts on the default tags, a tag since archived or deleted is dropped, and deleting a board forgets its tags. The status filter and name search carry over from board to board and are not remembered (owner, 2026-12-05). |

Dropped: Positions (positions come from the export; groups are fixed in code), the Tactic
Editor (the Tactics page above replaces it; owner, 2026-12-06), the Error page
(an error boundary replaces it), and the screenshot refresh and upload.

The current save is kept in app state and remembered in the browser's local storage. Player
links use the game's `Unique ID` within the current save. A bookmarked player that is not in
the current save shows "not found in this save" and links to the Saves page. Putting the save in
every route was the alternative; it makes URLs longer, and links across saves are not needed by
a single user.

Starting choices on pages with filters: the status filter starts on Roster and Scouted, so
Released and Scouted Cuts are hidden until chosen (owner, 2026-12-01). The tag filter starts on
the default tags, or on none if no tag is a default. On Player Tags it starts on none, so every
player shows while tagging (owner, 2026-12-03). The Roster and Role Matrix use these on a save's
first visit and then remember the owner's choices, and the Boards side list remembers its tags per
board; the other pages start from them every time (owner, 2026-12-05).

Lists sorted by name sort by last name, ignoring accents and capitals, so "Ødegaard" sorts with
the Os (owner, 2026-12-03).

## 2. Visual direction (decided by the owner 2026-11-29)

Chosen from three rounds of mockups ("Pitchside", version 3, with the changes below).

- **Palette and feel.** Cool dark slate background, teal accent, compact rows. Scouted player
  names in light blue (the info colour); Released and Scouted Cuts names, when shown, in the
  danger colour. Contract expiring within a year in amber.
- **Personality and playing time.** Personalities are colored by tier: elite (Model Citizen to
  Professional), strong (Fairly Professional, Spirited, Resilient), and a warning from Sporting
  down. Playing time is gold for Star Player, elite for Important Player and strong for Regular
  Starter, with a warning for any loan. A player with no personality, as on every shortlist, is
  not colored (owner, 2026-12-03: ported from the previous version).
- **Position colours** (owner, 2026-12-06). A player's pill shows every position they can play,
  not one group. Each game position maps to a colour category: CB = D (C); OB = D (L/R) and
  WB (L/R); DM; CM = M (C); AM = AM (C); W = AM (L/R) and M (L/R); CF = ST (C); GK. The pill takes
  the largest of these combos that includes the category of Best Pos and whose categories the
  player fully covers, in this priority order for ties: CF/AM/W, CM/DM/AM, CB/DM, CB/OB, OB/W,
  CM/DM, AM/CM, CF/W, CF/AM; else the category of Best Pos alone. The pill text is the combo
  label, and the hover title names the positions. The position group (filters, grouping) is
  unchanged. A Best Pos with no category falls back to the position group's colour and code, in
  the earlier five families: goalkeeper `#f59e0b`, defence `#60a5fa`, midfield `#4ade80`,
  attacking midfield and wing `#c084fc`, striker `#f87171`.

  | Combo | Fill | Text |
  |---|---|---|
  | GK | `#64748b` | white |
  | CB | `#3b82f6` | dark |
  | CB/OB | `#7dc0fb` | dark |
  | OB | `#cfeafe` | dark |
  | OB/W | `#d9f99d` | dark |
  | CB/DM | `#166534` | white |
  | DM | `#0f766e` | white |
  | CM/DM | `#2dd4bf` | dark |
  | CM | `#4ade80` | dark |
  | CM/DM/AM | `#65a30d` | dark |
  | AM/CM | `#a3e635` | dark |
  | AM | `#fb923c` | dark |
  | W | `#facc15` | dark |
  | CF/W | `#f9a8d4` | dark |
  | CF/AM | `#ea580c` | dark |
  | CF/AM/W | `#c084fc` | dark |
  | CF | `#f87171` | dark |

  Dark text is `#0f172a`, white is `#ffffff`. The owner can override a player's colour on Player
  Details (Position colour: Automatic, or one of the 17); an import leaves the override alone.
  The mapping is in `web/src/calc/positionColours.ts`.
- **Board cards** use the position colour for the whole tile, with the text colour from the table
  above, in place of the earlier top strip. The pill on a tile is shown as an outline, and the name
  and the card's other text take the tile's text colour. The Scouted blue name would vanish on a
  coloured tile, so a Scouted player's tile has a dashed border and a small "Scouted" label
  instead. The amber warning on a card line (a contract within a year) is shown bold and underlined
  on a tile, since amber is not readable on every colour. The chips keep their dark fill. The
  Boards side list shows the same pill after the name (owner, 2026-11-30 and 2026-12-06).
- **Board card layout** (owner, 2026-12-06). Every card is 322 by 176 board pixels. Top row: the
  name with the pill. The left area has a header row (In possession, Out of possession) and one
  row per position the player can play, best position first, at most four, each starting with the
  position code (CB, FB, WB, DM, CM, OM, AM, W, ST, GK) and showing the role name small above its
  score in two cells; a dash where there is no role; "+N" in the code column of the header row,
  with a hover listing the rest. Full role names and the full position list show on hover. A right
  column, set off by a rule, shows Age, Expires, Wage, Playing time (with the Loan badge) and, at
  the bottom, two footprints (left first) on a dark `#0f172a` chip, 16 by 27 px each, filled by the
  owner's level: 1 `#ef4444`, 2 `#f97316`, 3 `#facc15`, 4 `#a3e635`, 5 `#4ade80`, 6 `#16a34a`, not
  set `#475569`, with a hover such as "Left foot: Fairly Strong". The chips run along the bottom.
  With a tactic, each pair is limited to the tactic's roles, with a dash where it has none. With
  one phase shown (In possession or Out of possession) the card keeps its size and rows: the
  header and each row have a single wide cell, and the full role name is drawn larger (0.68rem
  instead of 0.58rem) above a larger score (0.78rem instead of 0.75rem).
- **Controls.** Rounded pill buttons, filter chips and position-group badges. The
  current nav item and active filters are highlighted with a teal pill, except tag filter
  pills, which use the tag's colour.
- **Tag colours.** Eight: teal `#14b8a6`, blue `#3b82f6`, pink `#f472b6`, orange `#fb923c`,
  lime `#a3e635`, tan `#d4a373`, white `#f1f5f9`, slate `#94a3b8`. A tag with no colour is teal.
  A tag filter pill that is chosen is filled with the tag's colour, with dark `#0f172a` text;
  one that is not chosen has the usual surface background and a border in the tag's colour.
  The Import page, Player Tags column headings, board cards and the Boards side list's tag
  filter do not use tag colours. The
  values are the `--tag-*` variables in `web/src/styles.css`. Considered and not chosen: blue,
  indigo and violet together, which look too alike (owner, 2026-12-05).
- **Number columns.** Right-aligned with tabular figures, so decimals line up. Each number column
  keeps a fixed slot to the right for "±". It is empty for exact values, so uncertainty never
  shifts the alignment. A best role's score has its own column for the same reason.
- **Uncertainty, roster and other tables.** A muted "±n" after the value. n is half the score's
  possible swing (FM27-DESIGN section 5, D4), rounded to a whole number.
- **Uncertainty, heatmaps.** A cell built on ranges or unknowns shows the score range (for
  example `36–54`) instead of a single score. Colour and sorting use the calculated score. The
  range itself marks the cell, so there is no extra border or fading. A range whose ends round to
  the same whole number shows the score instead.
- **Heatmap.** Red (weak) to green (strong), scaled to the players shown, as in FM26 (including
  its minimum spread of 15 points), with colours softened for the dark background. The heatmap
  is one solid block: every cell the same width and height, no gaps and no rounded corners, so
  no outlier is missed because its cell is smaller. Considered and not chosen: a one-colour teal
  scale. The scale keeps FM26's cubic curve, so only the best scores turn green, at 60%
  saturation and 35% lightness instead of FM26's 70% and 35% (`web/src/calc/heatmap.ts`). "The
  players shown" means after the status, tag and group filters, not the name search, so colours
  do not shift while typing (owner, 2026-12-03).
- **Player Details attributes.** Exact values in white, ranges as the range only in grey (for
  example `13–18`), unknowns as a muted dash. The derived value used in calculations is never
  shown.
- **Tables** have name search and a column chooser above them.
- The confidence percentage itself is not shown. It is still computed for the "±" and the score
  range, and may appear on hover.
