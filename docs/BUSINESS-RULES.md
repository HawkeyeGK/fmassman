# Business Rules

The intended behavior of FMAssman. Where this document and the code disagree, this document is
the intent and the code is the bug.

**Draft, 2026-11-29.** Rules marked *(from code)* describe what the code does today and are
waiting for the owner to confirm them as intent. Rules marked *(Owner decision)* are confirmed.
Open questions are under Undecided at the end.

## 1. Purpose and access

- FMAssman is a supplement to Football Manager, not a cheat. It holds only what the game shows
  the owner. Hidden values the game does not display are never stored, even if a tool can read
  them. *(Owner decision)*
- There is one user, the owner. Every page and API call that reads or changes data needs the
  owner signed in. *(from code: the `admin` role on `/api/*`)*
- The Miro routes (`/api/miro/*`) stay open to anyone for now, so the Miro integration keeps
  working. Securing them is researched during the Miro redesign (section 7). *(Owner decision,
  2026-11-29)*

## 2. Player data and import (FM27)

*Source: owner decisions for the FM27 rework, recorded 2026-11-29.*

- FM27 is a fresh start. Data from the FM26 version is not migrated. *(Owner decision)*
- Players come from CSV exports made in the game with FM View Exporter (a BepInEx plugin; F9
  exports the table on screen). Squad and shortlist exports are the expected inputs.
  *(Owner decision)* Screenshot reading with OpenAI is the FM26 method and is being replaced.
- Every attribute has a whole-number value, so calculations always work with integers.
  *(Owner decision, 2026-11-29)*
- When the game shows an attribute exactly, the value is that number. When the game shows a range,
  the range is stored alongside a derived value (section 3). A blank is stored as the range 1-20
  with its derived value. *(Owner decision, 2026-11-29)*
- An attribute with a stored range is derived, not known. Pages and calculations can always tell
  the two apart. *(Owner decision, 2026-11-29)*
- A derived value can be worked out on import or when calculating. Either is fine, as long as the
  range it came from is kept with it. *(Owner decision, 2026-11-29)*
- A player is identified by the game's unique player ID from the export. This depends on FM View
  Exporter being able to include that column; check it against the first CSV samples.
  *(Owner decision, 2026-11-29)*
- When an export contains a player already stored, the new values are kept as a new snapshot
  dated by the in-game date, and the latest snapshot is the one shown. Earlier snapshots are
  kept for progression tracking (issue #44). *(Owner decision, 2026-11-29)*
- Squad and shortlist (scouted) players are stored together. Each player has a status that says
  which they are, and pages filter by it. Signing a scouted player changes the status.
  *(Owner decision, 2026-11-29)*
- Star ratings (Ability, Potential, Role Ability) are for information only and are as good as
  the latest export. They are not used in calculations. *(Owner decision)*
- fmsave may be added later to supply data the exporter cannot reach. It must still follow the
  first rule in section 1. *(Owner decision: considered, not planned)*
- FM26 (the code today) identifies a player by name and replaces the previous attributes on
  each import, with no history. FM27 changes both, as above. *(from code)*

## 3. Derived attributes and role fit

*Source: `Shared/PlayerAnalyzer.cs`, `Shared/RoleFitCalculator.cs`.* The formulas are from the
code and stay in FM27 as they are. *(Owner decision, 2026-11-29)*

### Values used in calculations (FM27, experimental)

The owner wants to try different approaches here before settling on one. *(Owner decision,
2026-11-29)* The starting approach:

- An exact attribute is used as it is.
- A ranged attribute uses the midpoint of the range, rounded down: `15-20` gives 17, `12-16`
  gives 14.
- A blank attribute is treated as the full range 1 to 20, so it uses 10.
- Every role fit and derived attribute is shown with a confidence percentage, so a score built
  on ranges and blanks can be told apart from one built on exact values. How the percentage is
  worked out is undecided.

### Formulas

- Attributes are on the game's 1 to 20 scale.
- Derived attributes are the average of their attributes as a percentage of 20, to one decimal:
  - Speed: Pace, Acceleration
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
- Role fit for a role is the sum of each weighted attribute times its weight, divided by 20 times
  the sum of the weights, as a percentage to one decimal. Results are shown best first.
- Each role belongs to one phase, in possession or out of possession, and has a category.
- Goalkeepers are scored only against Goalkeeper roles. Outfield players are never scored
  against Goalkeeper roles. A player is a goalkeeper when they have goalkeeping attributes.
- FM26 (the code today) counts a missing attribute as 0. FM27 uses the values above instead.
  *(from code)*

## 4. Roles

*Source: `Api/Services/CosmosRoleService.cs`, `Shared/roles.json`.* *(from code)*

- `roles.json` is the baseline role list. The owner can edit roles and their weights in the app.
- Reset replaces the stored roles with the baseline.

## 5. Tags

*Source: `Api/Repositories/CosmosTagRepository.cs`, roster pages.* *(from code)*

- A player can have any number of tags.
- A tag is rostered or not, can be a default filter, and can be archived. It has a display order.
- Roster pages start filtered to the default tags, or to the rostered tags when no tag is a
  default.
- Players with an archived tag are shown in the danger color; players with no rostered tag in
  the info color.
- A tag cannot be deleted while any player has it.

## 6. Positions and tactics

*(from code)*

- The owner keeps a list of position badges, each with a name, a short code and a color
  (Positions admin page, issue #78). The owner can give each player one badge, shown as their
  primary position on the roster, role pages and player page. On the player page, a badge with
  code `GK` decides whether a refreshed profile is read as a goalkeeper. This badge is a label for
  display. It is not the list of positions the game says a player can play.
- Issue #78 also asked for hybrid colors (for example Defender + Midfielder = green). They were
  never built.
- A tactic has a name and a list of in-possession roles and out-of-possession roles.

## 7. Miro

- Miro stays as a feature in FM27. How it is built may be redesigned; check the current Miro
  API before designing it. *(Owner decision)*
- Today one board (setting `MiroBoardId`) receives players pushed from the player details page,
  and the app keeps one set of Miro tokens. *(from code)*
- The redesign researches whether the Miro routes can require sign-in without breaking the
  integration. *(Owner decision, 2026-11-29)*

## Undecided

- How the confidence percentage is worked out (for example, the share of the role's weight that
  comes from exact attributes, or something that also credits narrow ranges).
- Whether the calculation approach in section 3 changes after experimenting.
- What to do if the export cannot include the game's unique player ID.
- Positions in FM27: whether to store the positions the game says a player can play (several per
  player, possibly with the game's familiarity level) if the export includes them, and whether
  the primary-position badge stays, becomes several badges, or is replaced by them.
- The list of player statuses besides squad and shortlist (for example loaned out, sold,
  released), and how they relate to the existing tags.
