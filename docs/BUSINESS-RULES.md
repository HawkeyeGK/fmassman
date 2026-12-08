# Business Rules

The behavior of FMAssman that matters: what happens to data, how values are calculated, and what
the owner can rely on. Where this document and the code disagree on these, the code is the bug.
How pages look and are laid out is in docs/UI-DESIGN.md and can change when the owner agrees.

Rules marked *(Owner decision)* are confirmed by the owner. Open questions are under Undecided at
the end.

## 1. Purpose and access

- FMAssman is a supplement to Football Manager, not a cheat. It holds only what the game shows
  the owner. Hidden values the game does not display are never stored, even if a tool can read
  them. *(Owner decision)*
- There is one user, the owner. Every page and every read or write of data needs the owner
  signed in. The Firestore security rules allow the owner's Google account and nothing else.
  *(Owner decision, 2026-11-29)*

## 2. Player data and import

- Data from the previous version of the app is not migrated. *(Owner decision)*
- Players come from CSV exports made in the game with FM View Exporter (a BepInEx plugin; F9
  exports the table on screen). Squad and shortlist exports are the expected inputs.
  *(Owner decision)*
- Every attribute has a whole-number value, so calculations always work with integers.
  *(Owner decision, 2026-11-29)*
- When the game shows an attribute exactly, the value is that number. When the game shows a range,
  the range is stored alongside a derived value (section 3). An unknown attribute (`-` in the
  export) is stored as the range 1-20 with its derived value. *(Owner decision, 2026-11-29)*
- An attribute with a stored range is derived, not known. Pages and calculations can always tell
  the two apart. *(Owner decision, 2026-11-29)*
- A derived value can be worked out on import or when calculating. Either is fine, as long as the
  range it came from is kept with it. *(Owner decision, 2026-11-29)*
- The owner runs several saves at the same time. Every player and their attribute history belong to a save, and
  a player is identified by the save together with the game's unique player ID (`Unique ID` in the
  export). The same ID can mean different players in different saves, because players the game
  generates during a career get new IDs. *(Owner decision, 2026-11-29)*
- Saves are created and renamed in the app. Deleting a save removes every player, their history
  and the save's tags and boards, so it is done only through a reviewed data change with a dry-run
  count first, not from a button in the app. *(Owner decision, 2026-11-29)*
- Imports assume the game's US English display settings: dollars, salary per year (`$42K p/a`),
  height in feet and inches, and US date format. *(Owner decision, 2026-11-29)*
- Salary and transfer value can each be a single amount or a range. `$0` is a real value, not an
  unknown. *(Owner decision, 2026-11-29)*
- `N/A` for Salary or Expires means the player has no professional contract (for example a youth
  prospect who has not signed one). It is not an unknown. *(Owner decision, 2026-11-29)*
- A blank Expires means the same as `N/A`: no contract. A Transfer Value of `Not for Sale` is
  kept as Not for Sale, and when sorting by value it ranks above every amount. A player is on
  loan when Playing Time is `Out On Loan`; the export's Inf flag `Loa` does not mean on loan.
  *(Owner decision, 2026-12-02)*
- A Unique ID on more than one row of a file is ambiguous, so every row with it is skipped.
  *(Owner decision, 2026-12-02)*
- A player's name is stored as the export gives it. Where a page needs a first and last name,
  the first word is the first name and the rest is the last name, so "André-Franck Zambo
  Anguissa" is André-Franck and Zambo Anguissa. A one-word name such as "Alisson" is all last
  name. *(Owner decision, 2026-12-02)*
- The export has no in-game date. The owner enters it on import; the field starts blank and the
  import cannot be saved without it. *(Owner decision, 2026-11-29)* When the date is more than a
  year before or after the save's last import date, the import asks for confirmation first,
  because a wrong date cannot be undone in the app. *(Owner decision, 2026-12-03)*
- The app captures these fields: name, date of birth, height, age, personality, playing time
  (which also tells whether the player is on loan), salary, contract expiry, transfer value, the
  47 attributes, `Unique ID`, `Position` and `Best Pos`. Other columns in an export are ignored
  (for example Media Handling and Media Description). Capturing more fields is a future enhancement.
  *(Owner decision, 2026-11-29)*
- The owner chooses an export's columns in the game's view. Every field the app captures must be
  in the export, except Personality, which the shortlist view cannot show. If a column is
  missing, the import stops without saving anything and names the columns to add to the view
  before exporting again. A blank cell in a column that is present leaves that field empty, which
  is different from an unknown attribute, and an import never clears a value an earlier export
  supplied. *(Owner decision, 2026-12-02)*
- When an export contains a player already stored, the player's profile values (age, salary,
  value, playing time, personality and the rest) are replaced by the new ones, and only the
  latest are kept. The 47 attributes, ranges included, are also kept for each in-game date, so
  attribute progression can be tracked (issue #44). A second import on the same in-game date
  replaces that date's attributes. *(Owner decision, 2026-11-29)*
- An import dated before a player's stored in-game date adds that date's attributes to the
  player's history and adds the chosen tags, but keeps the player's newer profile, attributes and
  status. The preview shows which players this applies to. *(Owner decision, 2026-12-03)*
- Every player has one status: Roster, Released, Scouted or Scouted Cuts. The four statuses are
  the same in every save. *(Owner decision, 2026-12-01)*
- A squad export sets every player in it to Roster, whatever their status was, so a signed or
  returning player becomes Roster. A shortlist export sets new players and players in Released
  or Scouted Cuts to Scouted, and leaves Roster players as Roster, because the game keeps signed
  players on shortlists. *(Owner decision, 2026-12-01)*
- An import never changes the status of a player who is not in it. The owner moves players to
  Released or Scouted Cuts by hand. *(Owner decision, 2026-12-01)*
- fmsave may be added later to supply data the exporter cannot reach. It must still follow the
  first rule in section 1. *(Owner decision: considered, not planned)*

## 3. Derived attributes and role fit

The formulas are carried over unchanged from the previous version of the app.
*(Owner decision, 2026-11-29)* Athleticism is the one addition since. *(Owner decision,
2026-12-05)*

### Values used in calculations (experimental)

The owner wants to try different approaches here before settling on one. *(Owner decision,
2026-11-29)* The starting approach:

- An exact attribute is used as it is.
- A ranged attribute uses the midpoint of the range, rounded down: `15-20` gives 17, `12-16`
  gives 14.
- An unknown attribute is treated as the full range 1 to 20, so it uses 10.
- A score built on ranges or unknowns can always be told apart from one built on exact values.
  Each attribute has a certainty: 1 for an exact value, 1 minus (range width ÷ 19) for a range,
  so 0 for unknown. A score's confidence is the weighted average certainty of the attributes it
  uses, with the score's own weights. Equivalently, it is the share of the score's possible swing
  (all attributes at the bottom of their ranges against all at the top) that is already pinned
  down. *(Owner decision, 2026-11-29)*
- Pages show how uncertain a score is. Colour and sorting use the calculated score.
  *(Owner decision, 2026-11-29)*

### Formulas

- Attributes are on the game's 1 to 20 scale.
- Derived attributes are the average of their attributes as a percentage of 20, to one decimal:
  - Speed: Pace, Acceleration
  - Athleticism: Pace, Acceleration, Jumping Reach, Strength
  - DNA: Bravery, Composure, Concentration, Determination, Teamwork
  - Aggressive defense: Tackling, Aggression, Bravery, Work Rate, Acceleration, Stamina
  - Cautious defense: Positioning, Concentration, Anticipation, Decisions
  - Direct attack: Crossing, Heading, Aggression, Bravery, Work Rate, Acceleration, Agility,
    Balance, Jumping Reach, Pace, Stamina, Strength
  - Possession attack: First Touch, Passing, Technique, Anticipation, Composure, Decisions,
    Flair, Off the Ball, Teamwork, Vision
- Gegenpress is weighted: (2 x the sum of Work Rate, Stamina, Teamwork, Aggression,
  Anticipation, plus 3 x the sum of Acceleration, Pace, Decisions, Bravery, Tackling,
  Positioning) divided by 560, as a percentage to one decimal.
- Total attributes: outfield players sum the 36 non-goalkeeping attributes (technical, set
  pieces, mental, physical). Goalkeepers sum 35: the 11 goalkeeping attributes, First Touch,
  Passing, and the mental and physical attributes. Ranged attributes use their calculation
  value. *(Owner decision, 2026-11-29)*
- Role fit for a role is the sum of each weighted attribute times its weight, divided by 20 times
  the sum of the weights, as a percentage to one decimal. Results are shown best first.
- Each role belongs to one phase, in possession or out of possession, and has a category.
- Goalkeepers are scored only against Goalkeeper roles. Outfield players are never scored
  against Goalkeeper roles. A player is a goalkeeper when the game's position list for them
  includes `GK`. *(Owner decision, 2026-11-29)*

### Ranks and expiring contracts

- Personality and playing time sort by the previous version's ranks, and unknown values sort
  last. *(Owner decision, 2026-12-03: ported from the previous version)*
- A contract ending within a year of the save's last import date, or already ended, is pointed
  out. *(Owner decision, 2026-12-03)*

## 4. Roles

- `roles.json` is the baseline role list. The owner can edit roles and their weights in the app.
  *(Owner decision, 2026-11-29)*
- A role weights some of the attributes, each with a whole number from 1 to 10, and needs at least
  one. Outfield roles weight only the 36 non-goalkeeping attributes; goalkeeper roles weight only
  the 35 goalkeeper attributes (the same sets as total attributes, section 3).
  *(Owner decision, 2026-12-02)*
- Reset replaces the stored roles with the baseline. *(Owner decision, 2026-11-29)*
- Roles are shared by every save. *(Owner decision, 2026-11-29)*
- The owner can define named tactics, for example a gegenpress 4-2-3-1 and a counterattacking
  4-3-3. A tactic has a name and two lists of roles: In possession and Out of possession. Names
  are unique, ignoring capitals and spaces. Tactics are shared by every save. There is no default
  tactic. Tactics from the previous version are not carried over. *(Owner decision, 2026-12-06;
  replaces the 2026-12-01 decision that preferred roles replaced tactics)*
- Each page that shows best roles has its own tactic choice: No tactic or one of the tactics. The
  page remembers its choice in this browser, starts on No tactic, and a remembered tactic that was
  deleted counts as No tactic. *(Owner decision, 2026-12-06)*
- A player's best role in each phase is the best role within the chosen tactic. When no role of
  the chosen tactic applies to the player in a phase, for example a goalkeeper when only outfield
  roles are chosen, or with No tactic, it is the best of all roles, and the app shows that it is
  not one of the tactic's roles. *(Owner decision, 2026-12-03; tactic wording 2026-12-06)*
- Best fit for a position group picks the in-possession and out-of-possession pair with the
  highest average score across the group's players being shown. Goalkeepers are matched only with
  goalkeeper roles, and other players only with outfield roles; a pair never mixes the two.
  *(Owner decision, 2026-12-03)*
- Reset replaces the stored roles with the baseline and does not change tactics.
  *(Owner decision, 2026-12-06)*

## 5. Tags

- Tags belong to a save, and the owner defines them freely (for example First Team, Champions
  League, Wonderkids). A player can have any number of tags. *(Owner decision, 2026-12-01)*
- A tag can be a default filter and can be archived. It has a display order. An archived tag
  stays on its players but is no longer offered when tagging or filtering.
  *(Owner decision, 2026-12-01)*
- Tag names are unique within a save, ignoring capitals and spaces. An archived tag cannot be a
  default, so archiving a tag turns Default off. *(Owner decision, 2026-12-02)*
- Players can be filtered by status and by tags. Default tags are the tag filter's starting
  choice. No tags selected means any tag, so untagged players still show.
  *(Owner decision, 2026-12-01)* With tags selected, a player shows when they have any of them.
  *(Owner decision, 2026-12-03: kept from the previous version)*
- An import can apply one or more of the save's tags to every player in it. This only adds tags;
  it never removes tags a player already has. Choosing no tags is allowed.
  *(Owner decision, 2026-12-01)*
- A tag cannot be deleted while any player has it. *(Owner decision, 2026-12-01)*

## 6. Positions

- A player's positions come from the game, through the `Position` column of the export (for
  example `M (R), AM (RL), ST (C)`). A player can have several. *(Owner decision, 2026-11-29)*
- For default grouping on pages, each player also has one position group. The app sets it from
  the game's `Best Pos` (for example `AM (R)`), so the owner does not pick it by hand. The owner
  can still change it. A group the owner set stays as it is when a later export has a different
  `Best Pos`; a group the owner never set follows the latest `Best Pos`.
  *(Owner decision, 2026-11-29)*
- The position groups are the ten role categories, so position and role use one vocabulary.
  Each `Best Pos` maps to one group: *(Owner decision, 2026-11-29)*
  - Goalkeeper: GK
  - Center Back: D (C)
  - Full Back: D (L), D (R)
  - Wing Back: WB (L), WB (R)
  - Defensive Midfield: DM
  - Central Midfield: M (C)
  - Outside Midfield: M (L), M (R)
  - Attacking Midfield: AM (C)
  - Wing: AM (L), AM (R)
  - Striker: ST (C)
- A `Best Pos` not in the list above still imports, with no position group. The owner can pick
  one during the import, and it is saved as one the owner set.
  *(Owner decision, 2026-12-02 and 2026-12-03)*

## 7. Squad boards

- A save has any number of boards, each with a name. A board is a free canvas, not a pitch,
  where the owner places player cards and arranges them by dragging (for example squad depth or
  competition registration). *(Owner decision, 2026-11-30)*
- A player can be on any number of boards, once per board. Removing a card takes the player off
  that board only. *(Owner decision, 2026-11-30)*
- Cards always show the player's latest data; nothing is copied or pushed. Every card on every
  board has one layout and one size. *(Owner decision, 2026-11-30; one layout 2026-12-06)*
- A card shows a pair of best roles, In possession and Out of possession, for each position the
  player can play, best position first, at most four (a "+N" lists the rest). A position's roles
  are those of its role category, found the same way as the position group from Best Pos
  (section 6); positions with no category are ignored and positions with the same category share
  a pair. The pair's roles are the best scoring In and Out role of that category, or a dash where
  there is none. When a board has a tactic, only the tactic's roles count: a position with no
  tactic role in a phase shows a dash for that phase. *(Owner decision, 2026-12-06)*
- A board can have a tactic, chosen and changed at any time; every card on the board then uses
  the tactic's roles. A new board has no tactic, and with no tactic every role of the category
  counts, so a board is fully useful without one (for example to work out tactics on a new save).
  There is no default tactic. A board whose tactic has been deleted behaves as a board with no
  tactic. Tactics are shared by every save; the choice belongs to the board. *(Owner decision,
  2026-12-06)*
- The role pairs on a board's cards can show both phases, only In possession or only Out of
  possession. This is a view setting remembered in the browser, not part of the board. Cards keep
  the same size in every mode. *(Owner decision, 2026-12-06)*
- When a player's status becomes Released or Scouted Cuts, their card is removed from every
  board in the save. If they later return to Roster or Scouted, they go back to the side list
  and are not placed on any board automatically. *(Owner decision, 2026-12-01)*

## Undecided

- Whether the calculation approach in section 3 changes after experimenting.
- Fields that may be captured later:
  - Nationality. The squad export gives a full name (`England`) and the shortlist export a code
    (`ENG`), so it would need a code-to-name cross-reference.
  - Star ratings (Ability, Potential, Role Ability). If captured, they are for information only
    and not used in calculations.
  - EU citizenship and other fields in the game's scouting views.
