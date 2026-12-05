# FM27 Design (working document)

Working design for the FM27 version of FMAssman, and its architecture until cutover step 8. At
step 8, with the .NET code removed, it is folded into ARCHITECTURAL_CONTEXT.md and this file is
removed (owner decision, 2026-12-01). Intended behavior stays in
docs/BUSINESS-RULES.md, and where things run stays in docs/INFRASTRUCTURE.md. This document only
refers to them.

**Status: reviewed, 2026-11-30; updated 2026-12-01.** Decisions D1 to D12 and the visual
direction were made by the owner on 2026-11-29 and are marked where they apply. Everything else is
either decided earlier (with its source named) or an implementation detail explained in place. On
2026-11-30 the owner replaced the Miro integration with Squad Boards built into the app (section
12), so there is no server code and no Cloud Run. On 2026-12-01 the owner replaced squad and
shortlist with four statuses, made tags free per-save filters that an import can apply, and
replaced tactics with preferred roles. The edits to other documents (section 13) are done.

Already decided and not reopened here: CSV import from FM View Exporter, no FM26 data migrated,
TypeScript, React with Vite, a static single-page app on Firebase Hosting, the browser talking to
Firestore `(default)` directly, Firebase Authentication with Google sign-in, us-central1, the GCP
free tier with credits for what isn't free,
Firestore PITR for backups, Firebase emulators on the home machine (portable JDK, firebase-tools
as a devDependency), no long-running branch, and the tag `fm26-final`.

## 1. Pages

The step 1 inventory was agreed with the owner on 2026-11-29: every recommendation accepted.

| Page | Route | From FM26 | Notes |
|---|---|---|---|
| Roster | `/` | Home | The current save's name in the header. Status filter (Roster, Released, Scouted, Scouted Cuts; starts on Roster and Scouted) plus tag filter. Columns: Name with a position group badge, Age, Personality, Playing time (with a Loan badge), Value (the range, one amount or Not for Sale, sorted by the top of the range), Salary per year, Expires, the seven derived attributes, TA, Best in and Best out (preferred roles; BUSINESS-RULES section 4). Sorted by last name; every player on one page; name search and a column chooser remembered in the browser. A score built on ranges or unknowns shows "±" (section 7.1). (Owner, 2026-12-03.) |
| Role Matrix | `/matrix` | In Possession, Out Possession, Goalkeepers | One page with an In / Out / Goalkeepers switch. Filters: role category (columns), position group (players), status, tags, and a "My roles" toggle that shows only preferred roles. The toggle starts on when any role is preferred; with none preferred it is off and points to the Roles page. Goalkeepers mode shows goalkeepers × goalkeeper roles for both phases. The category filter ("Roles") picks the columns and the position group filter ("Players") picks the rows, independently; both start on All and are hidden in Goalkeepers mode. Name search and a pinned player column, no column chooser. Sorted by last name; any role column sorts high to low first. (Owner, 2026-12-03.) |
| Role Pairs | `/role-pairs` | Role Pairs | "Best fit" picks a position group instead of a hand-set badge. Status and tag filters added. Goalkeepers are left out unless goalkeeper roles are picked. One row of controls: Best fit for (a position group), In possession and Out of possession role dropdowns grouped by category, Clear, and My roles (starts on when any role is preferred; preferred roles listed first). Picking a goalkeeper role limits the other dropdown to goalkeeper roles, and the reverse; picking a role by hand leaves Best fit. Table: Player, the in role, the out role and Average (the mean of the two), each with "±", sorted by Average high first; name search, no column chooser. (Owner, 2026-12-03.) |
| Player Details | `/player/:uniqueId` | Player Details + Player Editor | A Settings panel under the header card: Status, Position group and Tags, each change saved at once, the controls greyed out while saving. Position group offers Automatic (from Best Pos), which clears the owner's override, then the ten groups; picking any group marks it as the owner's. Tags shows every unarchived tag, plus any archived tag the player still has, so it can be removed. Delete asks first, removes the player, their attribute history and their cards on boards in one batch, and returns to the Roster (owner, 2026-12-03). A change to Released or Scouted Cuts takes the player's cards off every board in the same batch (section 12). Header card: name with group badge in the status colour, the data's in-game date and source; Profile (age, born, height, positions, Best Pos, personality, playing time with Loan); Contract (expires, amber within a year; salary; value); Ratings (the seven derived attributes and TA); Best in and Best out by the Roster's rule. The attributes in the game's layout: Technical (set pieces included), Mental and Physical for outfield players; Goalkeeping (with First Touch and Passing), Mental and Physical for goalkeepers. Role grid: an In / Out of possession switch, one heatmap row per category, preferred roles outlined. A player not in the current save shows "not found in this save" and links to Saves. Attribute history (issue #44) as a later step. No screenshot refresh. |
| Import | `/import` | Player Upload | CSV import (section 4). |
| Saves | `/saves` | new | Create, rename and switch saves. Reached from the current save's name in the header, not the nav, because saves change rarely (owner, 2026-12-02). |
| Tags | `/tags` | Tags | Tags of the current save. Default, Archived and order. An archived tag stays on its players but is not offered when tagging, filtering or importing. The Rostered switch is removed, because status replaces it (owner, 2026-12-01). One table with up/down order, the name, Default and Archived ticks, and Delete; every change saved at once. Archiving turns Default off. Delete asks first, and when players have the tag it says how many and offers Archive instead (owner, 2026-12-02). |
| Player Tags | `/tag-assignments` | Player Tags | Players × tag checkboxes, plus the position group override. Columns: Name with the group badge, Position group (Automatic from Best Pos, then the ten groups, as on Player Details), then one tick column per tag in display order. An archived tag gets a column, marked (archived), only while some player has it, and its tick shows only on those players' rows, so it can be removed but not added. Status and tag filters, with the tag filter starting on none so every player shows while tagging; name search; sorted by last name; a tag column sorts ticked players first. No column chooser and no bulk action. Each change is saved at once, and only that player's row is greyed out while it saves; a failed save stays listed above the table until dismissed (owner, 2026-12-03). |
| Roles | `/roles` | Roles | As today, plus a Preferred tick on each role (owner, 2026-12-01). An In / Out of possession / Goalkeepers switch, the role list (Preferred tick on each) beside a weights editor, and every change saved at once. Reset asks first, loads the baseline `roles.json` that ships with the app, and keeps the ticks of roles still in it. If the stored roles fail the check, the page offers Reset to repair them, keeping the ticks it can still read (owner, 2026-12-02). |
| Boards | `/boards`, `/boards/:boardId` | Miro, Miro Callback | Replaced by Squad Boards built into the app (section 12). No Miro connection. The save's boards as pill tabs with + New board; Rename (inline), move left and right, and Delete (asks first, with the card and heading counts) act on the open board, beside the Cards show view and Snap to grid. `/boards` opens the first board. (Owner, 2026-12-04.) |

Dropped: Positions (positions come from the export; groups are fixed in code), Tactics and
Tactic Editor (preferred roles replace them; owner, 2026-12-01), the Error page
(an error boundary replaces it), and the screenshot refresh and upload.

The current save is kept in app state and remembered in the browser's local storage. Player
links use the game's `Unique ID` within the current save. A bookmarked player that is not in
the current save shows "not found in this save" and links to the Saves page. Putting the save in
every route was the alternative; it makes URLs longer, and links across saves are not needed by
a single user.

## 2. Firestore data model

### Collections

```
saves/{saveId}                                   one per career save
saves/{saveId}/players/{uniqueId}                identity, settings, current profile and attributes
saves/{saveId}/attributeHistory/{uniqueId}       one per player: attributes by in-game date
saves/{saveId}/tags/{tagId}                      tags belong to a save
saves/{saveId}/imports/{importId}                one record per import (counts, errors)
saves/{saveId}/boards/{boardId}                  one per squad board (section 12)
config/roles                                     every role in one document
```

Per-save and shared scope as agreed (owner, 2026-11-29): players, attribute history and tags belong to a
save; roles are shared. `saveId` is a generated id, so a save can be renamed freely.
`uniqueId` is the game's `Unique ID`, which is unique only within a save (BUSINESS-RULES
section 2).

### Document shapes

TypeScript notation. `?` means the field can be absent.

```ts
// An attribute as stored. A number means exact; an object means a range.
// Unknown ("-" in the export) is stored as { lo: 1, hi: 20 }. The value used in calculations
// is derived in code (section 5), so changing the approach needs no data rewrite.
type Attr = number | { lo: number; hi: number };

type Money = { lo: number; hi: number };   // whole dollars; an exact amount has lo === hi

interface Save {
  name: string;
  createdAt: Timestamp;
  lastImportAt?: Timestamp;
  lastGameDate?: string;          // ISO yyyy-mm-dd
}

interface Player {
  uniqueId: string;               // also the document id
  name: string;
  dateOfBirth?: string;           // ISO
  heightInches?: number;          // 5'10" is stored as 70
  status: 'roster' | 'released' | 'scouted' | 'scoutedCuts';   // BUSINESS-RULES section 2
  tagIds: string[];
  positions: string;              // the game's text, e.g. "M (R), AM (RL), ST (C)"
  positionList: string[];         // parsed: ["M (R)", "AM (R)", "AM (L)", "ST (C)"]
  isGoalkeeper: boolean;          // positionList includes "GK" (BUSINESS-RULES section 3)
  bestPos: string;                // e.g. "AM (R)"
  positionGroup: string | null;   // section 6; null for a Best Pos not in the list
  positionGroupSetByOwner: boolean;
  updatedAt: Timestamp;

  // Current profile, replaced on every import. A blank cell keeps the field's earlier value.
  // Personality is the one field the shortlist export cannot carry.
  gameDate: string;               // ISO, in-game date of the import that last updated the player
  source: 'squad' | 'shortlist';  // which export last updated the player
  age?: number;
  personality?: string;           // squad export only
  playingTime?: string;
  onLoan?: boolean;               // derived from playing time
  salary?: Money | 'none';        // 'none' = N/A, no professional contract
  contractExpires?: string | 'none';
  transferValue?: Money | 'notForSale'; // 'notForSale' = "Not for Sale"; sorts above every amount
  attrs: Record<AttrKey, Attr>;   // current values, all 47; keys in section 4
  importId: string;               // the import that last updated the player
}

interface AttributeHistory {      // saves/{saveId}/attributeHistory/{uniqueId}
  byDate: Record<string, Record<AttrKey, Attr>>;   // key: in-game date, ISO
}

interface Tag { name: string; isDefault: boolean; isArchived: boolean; order: number; }

interface RolesConfig {           // config/roles
  roles: { id: string; name: string; category: string; phase: 'InPossession' | 'OutPossession';
           preferred: boolean;    // shown by the "My roles" toggle; kept by Reset
           weights: Partial<Record<AttrKey, number>> }[];   // whole numbers 1-10, at least one (BUSINESS-RULES section 4)
  updatedAt: Timestamp;
}

interface ImportRecord {
  at: Timestamp; gameDate: string; fileName: string; kind: 'squad' | 'shortlist';
  added: number; updated: number; unchanged: number; older: number;
  skipped: { row: number; reason: string }[];
}
```

Notes:
- A field missing from an export is absent, which is different from an unknown attribute. An
  import never clears a value an earlier export supplied (BUSINESS-RULES section 2). This only
  affects profile fields on the player record: both exports include all 47 attributes.
- History keeps only the 47 attributes, one entry per in-game date. Ranges stay ranges, so
  history shows scouting knowledge narrowing as well as the player improving. Other profile
  values (age, salary, value, playing time, personality) are not kept over time (owner,
  2026-11-29). The newest history entry repeats the player's current attributes, so history is
  complete on its own.
- An import sets one date's entry in `byDate` directly (a field-path update), with no read
  first. A second import on the same in-game date overwrites that entry. That covers a player
  in both the squad and shortlist exports on one day.
- Derived attributes, role fits and confidence are never stored. They are computed in the
  browser from the player's `attrs` and the roles, so editing a role never leaves stale scores.
  This is cheap: about 250 players × 88 roles.
- Total attributes (the roster's TA) is computed, not stored. See D9.
- `config/roles` is not written until the owner first changes a role; until then the app uses
  the baseline (owner, 2026-12-02). Every change rewrites the whole document after the check in
  `web/src/data/roleConfig.ts`; the rules do not check roles. The last write wins if two tabs
  edit roles at once, which is accepted for one user (owner, 2026-12-02).
- A tag change writes only the fields it changes, after the check in
  `web/src/data/tagConfig.ts`; the rules do not check tags. Tag names are unique in a save,
  checked in the app against the loaded tags. Delete first counts the players with the tag on the
  server (one aggregate read) and is refused if any have it. The count and the delete are two
  steps, so a player tagged in another tab between them would keep the deleted tag's id; pages
  treat an unknown tag id as absent (owner, 2026-12-02).
- A Player Details edit writes only the fields it changes (status, tags, or the position group
  with its owner flag), after the check in `web/src/data/playerEdits.ts`, then reads the player
  back once. A change to Released or Scouted Cuts, and Delete, first read the save's boards and
  write the card removals in the same batch as the player (section 12). Edits in a tab run one
  at a time. Tags are written as the whole list, so a change
  made in another tab at the same moment can be overwritten, which is accepted for one user
  (owner, 2026-12-03).
- Cosmos-specific rules in CLAUDE.md (partition keys, `[JsonProperty("id")]`) do not apply to
  Firestore. Section 11 lists the CLAUDE.md edits this implies.

### History storage (D1, decided by the owner 2026-11-29)

The player record holds the current profile and attributes. One history record per player holds
every set of attributes by in-game date.
- Reads: the roster, matrix and role pairs pages read one record per player. Viewing a player's
  history is one more read.
- Writes: an import writes two records per changed player. Deleting a player deletes two
  records.
- Size: one set of 47 attributes is about 1 KB exact, and up to about 2 KB if most are ranges.
  At about one import a month for at most ten years (owner's estimate), that is around 120
  entries, or 120 to 240 KB, against Firestore's 1 MiB limit per record. If a record ever got
  close, history could be split into one record per season without changing anything else.
- Questions across players (for example "who improved most this season") read every player's
  history record, one read per player. If that becomes a common view, a small "change since
  last import" figure can be kept on the player record.

Considered and not chosen: one record per snapshot (up to ~120 reads to view one player's
history), and history inside the player record (every roster load downloads all of it).

### Read and write budget

The free tier is 50,000 reads, 20,000 writes and 20,000 deletes a day, and 1 GiB stored
([Firestore quotas](https://firebase.google.com/docs/firestore/quotas)). Expected use:
- Pages load the current save's players once per session into an in-memory store shared by
  every page: about 30 squad players plus a few hundred shortlist players. They are re-read only
  after an import or a save switch. Edits update the store and write one document. Pages use
  one-time reads (`getDocs`), not live listeners.
- Roles are one document (`config/roles`) instead of 88, so loading roles costs one read.
- Player Details colours its scores against the Roster players of the same kind (outfield or
  goalkeeper), or the player's own scores when there are none (owner, 2026-12-03). That uses the
  in-memory store, not a second roster read (FM26 re-reads every player on each visit).
- An import of 300 players is at most about 600 writes (player and history record) plus one
  import record.
- Estimate: under 5,000 reads and 1,000 writes on a heavy day.

Firestore's offline (IndexedDB) cache is not enabled at first. The in-memory store covers the
need, and the cache's billing rules on re-query are something to confirm before relying on them.

## 3. Security rules

Firebase Authentication with Google lets any Google account sign in. The rules are what limit
data to the owner.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email == 'OWNER_EMAIL';   // the owner's Google address, written in
    }
    match /saves/{saveId}/{document=**} { allow read, write: if isOwner(); }
    match /config/roles                 { allow read, write: if isOwner(); }
    // Anything not listed is denied to every browser. Boards live under saves/ (section 12).
  }
}
```

**How the rules recognise the owner (D2, decided by the owner 2026-11-29):** by the owner's
verified Google email address, written directly into `firestore.rules` in the repo. The owner
accepts that the address is public, because it is already public as the repository owner.
- It is equally secure as matching a UID. Google is the only sign-in provider and it issues
  only verified addresses, and the rule also checks `email_verified`.
- The rules are correct from the first deploy. A UID would only exist after the owner's first
  sign-in, which would mean a second deploy.
- The rules tests use the real rules file and sign in to the Auth emulator with the owner's
  address and with a second, fake address that must be refused.
- Considered and not chosen: the UID in the rules, a custom `admin` claim set by a script, and
  the email filled in at deploy time from a GitHub variable.

Also:
- Writes are validated lightly. The rules check only that a player's `status` is one of the
  allowed values. Every player write in the browser first checks the uniqueId, the status and all
  47 `attrs`: each a whole number from 1 to 20 or `{lo, hi}` within 1 to 20 with lo <= hi
  (web/src/data/validate.ts). The attribute check is not in the rules because, measured in the
  emulator on 2026-12-02, it goes over Firestore's limit of 1000 expressions per request when
  most attributes are ranges (owner decision, 2026-12-02). Full schema validation in the rules
  was left out because it doubles the model in a second language that is hard to test.
- The rules are tested with `@firebase/rules-unit-testing` against the emulator, in CI
  (section 9): the owner can read and write, another signed-in user and an anonymous user are
  refused, and paths outside the list are refused.
- A signed-in user who isn't the owner sees "This account has no access", not an error.
- The Firebase web config (API key, project id) ships in the browser bundle. Firebase documents
  it as public, not a secret. The rules are the protection. As a second layer, the browser API
  key is restricted to the hosting domains in the Google Cloud console.

## 4. CSV import

### Flow (all in the browser)

1. The owner opens Import. The current save is shown. The in-game date field starts blank and
   is required (BUSINESS-RULES section 2).
2. The owner picks one `.csv` file, with the file dialog or by dragging it onto the page. The
   dialog offers only `.csv`, which hides the `.html` copy the exporter writes beside each
   export. One file per import (owner, 2026-12-01). Choosing a file only selects it. With a
   file chosen and the date entered, the owner presses Preview, and only then is the file read,
   with the browser's File API. It is never uploaded anywhere (owner, 2026-12-05). Raw exports
   are not kept (INFRASTRUCTURE, backups).
3. The file is parsed (D3). A UTF-8 BOM is removed. Rows are split respecting quotes, because
   `Position` (`"M (R), AM (RL), ST (C)"`), `Height` (`"5'10"""`) and Media Handling
   (`"Evasive, Unflappable"`) contain commas or quotes. Only a comma separates fields, and a
   file with an unclosed quote is refused.
4. The kind is detected from the headers: a squad export has `Player`, a shortlist export has
   `Name`. Every captured column is required: `Unique ID`, the name, `Position`, `Best Pos`,
   `DOB`, `Height`, `Age`, `Playing Time`, `Salary`, `Expires`, `Transfer Value`, the 47
   attributes, and `Personality` for a squad. If any is missing, the import stops before
   anything is saved and lists the columns to add to the view (BUSINESS-RULES section 2).
5. Each row is converted (rules below). A bad row is skipped with its row number and reason;
   other rows continue. A Unique ID on more than one row skips every row with it. Limits:
   5,000,000 characters, 10,000 rows, text cells up to 100 characters, and a Unique ID of 1 to
   20 digits.
6. The rows are compared with the players already in the store. The Import button and a counts
   line sit beside Preview, above filter pills (All, New, Updated, Unchanged, Older, Skipped)
   and one table: Change, Player, Best Pos, Group, Status, Details. Updated rows list the
   changed fields. Older rows are dated before the player's stored date (BUSINESS-RULES section
   2). A player whose `Best Pos` has no group gets a group choice (owner, 2026-12-03). Changing
   the date, tags or a group choice updates the preview at once; choosing another file clears it
   until Preview is pressed. Import is enabled only while a preview is shown, and Preview is
   disabled once the chosen file has been previewed (owner, 2026-12-05).
7. The preview shows each player's status before and after the import (status rule below). The
   owner can pick any of the save's active tags to add to everyone in the file, or none; none
   starts ticked. On saving, a date more than a year from the save's `lastGameDate` asks for
   confirmation first.
8. Every player is checked before anything is written (`web/src/data/imports.ts`). The writes go
   in batches of up to 500 operations, and a player's record and history entry always share a
   batch. The import record and the save's `lastImportAt` and `lastGameDate` are written last;
   `lastGameDate` never moves back. The store re-reads the save and its players, even after a
   failure, and the page shows the counts with links to the players. Batches are not atomic
   together: after a failure, importing the same file with the same date again completes it.

Status rule (BUSINESS-RULES section 2): every player in a squad export becomes `roster`, which
is how a signed or returning player changes status. In a shortlist export, new players and
players in `released` or `scoutedCuts` become `scouted`, and `roster` players stay `roster`.
Players not in the file are never changed. The owner moves players to Released or Scouted Cuts
by hand on Player Details, which also removes their board cards (section 12).

Tags picked on the import page are added to each player's `tagIds`; tags a player already has
are kept (BUSINESS-RULES section 5).

Considered and not chosen (owner, 2026-12-01): several files in one import (each still needs its
own settings, and squad and shortlist imports rarely happen together); the app remembering the
exporter folder through the File System Access API (Chrome and Edge only, with repeated
permission prompts, for a monthly task); and a Cloud Storage drop folder (a new service, and the
file still has to get from the home machine to the bucket).

"Unchanged" means every captured field equals what the player record already holds. A status or
tag change makes the player Updated. An unchanged player on the same date gets no write. On a
later date its record is still written, so its `gameDate` moves forward; otherwise a later import
of a date in between would count as newer than the player's data (2026-12-03). The history entry
is written when the attributes changed or the date is later than the player's. An Older row
writes only that date's history entry, plus the player record when tags are added.

### Field conversion

| Export column | Stored as | Examples |
|---|---|---|
| `Unique ID` | `uniqueId` (string) | `2000281611` |
| `Player` (squad) or `Name` (shortlist) | `name`, as given; first and last name are worked out when shown | |
| `DOB` | ISO date, US month/day/year | `8/8/2007` → `2007-08-08` |
| `Height` | total inches | `5'10"` → 70 |
| `Age` | integer | |
| `Personality` | text | squad only |
| `Playing Time` | text; `-` → absent; `onLoan` is true only for `Out On Loan` | `Regular Starter` |
| `Salary` | `Money`, or `'none'` for `N/A` | `$23.5K p/a` → 23,500; `$43K - $52.5K p/a` → 43,000-52,500 |
| `Expires` | ISO date, or `'none'` for `N/A` or blank | `6/30/2027` |
| `Transfer Value` | `Money`; `$0` is a real value; `Not for Sale` → `'notForSale'` | `$2.5K - $26K`, `$1.2M` → 1,200,000 |
| `Position` | text plus parsed list | `D/WB (L)` → `D (L)`, `WB (L)` |
| `Best Pos` | text | `AM (R)` |
| 47 attributes | `Attr` | `7` → 7; `13-18` → `{lo:13, hi:18}`; `-` → `{lo:1, hi:20}` |

Ignored: everything else, for example Club, Nation, Media Handling, Media Description,
Recommendation, Rating, Ability, Potential, Best Role and Player's Interest (BUSINESS-RULES
section 2).

`onLoan` is true when Playing Time is `Out On Loan`, and false for any other value. The Inf
column's `Loa` is not used (owner, 2026-12-02).

Attribute keys reuse the names in `roles.json`, so the baseline roles work unchanged:

| Export header | Key | Export header | Key |
|---|---|---|---|
| Aerial Reach | AerialReach | Work Rate | WorkRate |
| Command Of Area | CommandOfArea | Acceleration | Acceleration |
| Communication | Communication | Agility | Agility |
| Eccentricity | Eccentricity | Balance | Balance |
| Handling | Handling | Jumping Reach | JumpingReach |
| Kicking | Kicking | Natural Fitness | NaturalFitness |
| One On Ones | OneOnOnes | Pace | Pace |
| Punching | Punching | Stamina | Stamina |
| Reflexes | Reflexes | Strength | Strength |
| Rushing Out (Tendency) | RushingOut | Corners | Corners |
| Throwing | Throwing | Crossing | Crossing |
| Aggression | Aggression | Dribbling | Dribbling |
| Anticipation | Anticipation | Finishing | Finishing |
| Bravery | Bravery | First Touch | FirstTouch |
| Composure | Composure | Free Kick Taking | FreeKickTaking |
| Concentration | Concentration | Heading | Heading |
| Decisions | Decisions | Long Shots | LongShots |
| Determination | Determination | Long Throws | LongThrows |
| Flair | Flair | Marking | Marking |
| Leadership | Leadership | Passing | Passing |
| Off The Ball | OffTheBall | Penalty Taking | PenaltyTaking |
| Positioning | Positioning | Tackling | Tackling |
| Team Work | Teamwork | Technique | Technique |
| Vision | Vision | | |

FM26 kept separate goalkeeper First Touch and Passing values, because the goalkeeper profile
screen showed them in the goalkeeping group. The FM27 export has one First Touch and one Passing
column for every player, so the goalkeeper-specific lookup goes away.

**CSV parser (D3, decided by the owner 2026-11-29): Papa Parse.** A mature CSV parser with no
dependencies of its own that rarely changes, so it suits the yearly upgrade plan. It handles
quoting, the BOM and odd line endings. Considered and not chosen: a parser written here.
Pinned at papaparse 5.7.1 and @types/papaparse 5.5.2.

## 5. Calculation module

Ported from `fmassman.Shared` (`PlayerAnalyzer`, `RoleFitCalculator`, `ScoutingConstants`) and
the client's `HeatmapColorScale`, as plain TypeScript functions with no Firebase or React
imports: `web/src/calc/`.

- `valueOf(attr)`: exact → the number; range → `Math.floor((lo + hi) / 2)`; so unknown → 10.
  This is the experimental starting approach in BUSINESS-RULES section 3, kept in one function so
  alternatives can be tried.
- `derived(attrs)`: Speed, DNA, Aggressive and Cautious defense, Direct and Possession attack,
  Gegenpress. The formulas are unchanged (BUSINESS-RULES section 3).
- `roleFits(player, roles, phase)`: weighted fit, best first. Goalkeepers (`isGoalkeeper`) are
  scored only against Goalkeeper roles, and outfield players never are.
- `confidence(...)`: one number per role fit and derived attribute (D4).
- Ranks and colour classes from `ScoutingConstants` and the roster view model (personality,
  playing time, contract, category order) are ported in `web/src/calc/scouting.ts` and
  `categories.ts`, and are now in BUSINESS-RULES section 3 (owner, 2026-12-03).

**Starting confidence formula (D4, decided by the owner 2026-11-29): credit narrow ranges.**
Each attribute gets a certainty `c`: exact `c = 1`, range `c = 1 − (hi − lo) / 19`, so unknown
(1-20) is 0. A score's confidence is the weight-averaged `c` of the attributes it uses, with the
score's own weights, as a percentage. Derived attributes use equal weights, and Gegenpress uses
its 2 and 3 weights.
- Meaning: it is the share of the score's possible swing that is already pinned down. Score the
  player with every attribute at the bottom of its range and again at the top. The gap is the
  swing. 100% means the score cannot move, and 0% means it could be anything.
- Worked example, Speed: Pace exact 15 and Acceleration 12-16 give Speed 72.5 with confidence
  (1 + 0.79) / 2 = 89%.
- Players with only exact attributes (the owner's own squad) always show 100%.
- Confidence does not say whether the midpoint guess is right, or whether the fit is good.
- Considered and not chosen: counting only exact attributes, so that a 15-16 range counts the
  same as unknown.
- The formula lives in one function so it can change after experimenting. Showing the swing
  itself next to a score (for example "61.8 (48–73)") is a possible later UI choice.

### Tests ported from FM26

The goal is proof that the TypeScript gives the same numbers as the .NET code.

1. **Golden fixtures from FM26.** On a branch of the current .NET code, add a test that runs
   `PlayerAnalyzer` over a handful of hand-made players (all 20s, all 10s, a mixed outfield
   player, a goalkeeper) with the real `roles.json`, and writes the results to
   `web/src/calc/__fixtures__/fm26-golden.json`. The branch is cut from the `fm26-final` tag
   and never merged, so the Azure site is not redeployed; the fixture file goes into the web app
   PR (section 10, cutover steps 3 and 5).
2. **Port the existing tests.** The 30 calculation tests in `RoleFitTests`, `PlayerAnalyzerTests`
   and `ScoutingConstantsTests` are rewritten in Vitest with the same names. FM26-only tests are
   dropped: missing attribute = 0, goalkeeper by attribute group, the separate goalkeeper First
   Touch and Passing. Each drop is listed in the PR.
3. **Golden test.** A Vitest test loads the fixture and checks that every derived value and role
   fit matches to one decimal.
4. **New tests** for FM27 rules: ranges, unknowns, `isGoalkeeper` from positions, confidence,
   and every import conversion in section 4, using rows from the sample exports.

The remaining .NET tests (Cosmos repositories, roster patch, JSON parser, tags) cover code that
has no FM27 equivalent and are not ported.

## 6. Position groups

Decided by the owner 2026-11-29 (D5): the list and mapping below. A later `Best Pos` change
moves a player whose group the owner never set, and a group the owner set stays as it is
(`positionGroupSetByOwner`). The groups are the same ten as
the role categories in `roles.json`. That means "best fit for position" on Role Pairs and the
category filter on Role Matrix use one vocabulary, and no Positions page or stored list is needed.

| Group | `Best Pos` values | Colour family |
|---|---|---|
| Goalkeeper | GK | goalkeeper |
| Center Back | D (C) | defense |
| Full Back | D (L), D (R) | defense |
| Wing Back | WB (L), WB (R) | defense |
| Defensive Midfield | DM | midfield |
| Central Midfield | M (C) | midfield |
| Outside Midfield | M (L), M (R) | midfield |
| Attacking Midfield | AM (C) | attack-midfield |
| Wing | AM (L), AM (R) | attack-midfield |
| Striker | ST (C) | attack |

A `Best Pos` not in this table imports with `positionGroup: null`, and the import preview lists
it so the owner can set the group (owner, 2026-12-02).

This needs a BUSINESS-RULES edit (section 13).

## 7. Front-end structure and dependencies

**UI dependencies (D6, decided by the owner 2026-11-29).** The owner leaves the look and feel
open; Bootstrap was a build aid in FM26, not a preference.

| Need | Decided | Considered and not chosen |
|---|---|---|
| Styling | Plain CSS with one file of design variables (palette, spacing, type) and per-component CSS modules, which Vite supports with nothing installed. Native `<dialog>`, `<select>` and checkboxes, styled. No styling library. | Tailwind (major versions need migrations); a component kit such as Mantine (the largest dependency, and the app looks like the kit) |
| Visual direction | Original dark theme for long sessions beside the game, chosen from mockups (section 7.1) | — |
| Tables | TanStack Table: headless (logic only, our markup and CSS) for sorting with our own compare rules, name search, column visibility, multi-column sort and a pinned player column. No outside dependencies beyond its own core package. Pinned at `@tanstack/react-table` 8.21.3, which depends only on `@tanstack/table-core` (owner, 2026-12-03). Version 9 also pulls in `@tanstack/react-store`. | Hand-written tables (smaller, but later column features would be invented piece by piece); a full data grid such as AG Grid (heavy, its own look, features not needed) |
| Routing | React Router | A small hand-written router |
| State | React context plus one store module for the current save's data | A state library (Zustand): not needed at this size |
| Firebase | the `firebase` JS SDK (modular imports) | — |
| CSV | Papa Parse (D3) | — |

The filters above each table (save, status, tags, position group, role category, My roles) are our own code. They
decide which rows reach the table. The sort rules for personality, playing time, contract dates
and money ranges are ours too, passed to TanStack Table as compare functions.

### 7.1 Visual direction (decided by the owner 2026-11-29)

Chosen from three rounds of mockups ("Pitchside", version 3, with the changes below).

- **Palette and feel.** Cool dark slate background, teal accent, compact rows. Scouted player
  names in light blue (the info colour); Released and Scouted Cuts names, when shown, in the
  danger colour. Contract expiring within a year in amber.
- **Controls.** Rounded pill buttons, filter chips and position-group badges. The
  current nav item and active filters are highlighted with a teal pill.
- **Number columns.** Right-aligned with tabular figures, so decimals line up. Each number column
  keeps a fixed slot to the right for "±". It is empty for exact values, so uncertainty never
  shifts the alignment. A best role's score has its own column for the same reason.
- **Uncertainty, roster and other tables.** A muted "±n" after the value. n is half the score's
  possible swing (section 5, D4), rounded to a whole number.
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

Dev dependencies: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`,
`@firebase/rules-unit-testing`, `firebase-tools`. ESLint is left out at first: `tsc --noEmit` in
strict mode is the code check. It can be added later.

Inside `web/src`:

```
main.tsx, App.tsx          routes, layout, sign-in gate, error boundary
auth/                      Google sign-in, owner check
data/                      the only code that imports Firestore: store, saves, players, tags, roles
calc/                      section 5 (no Firebase, no React)
import/                    CSV parsing and conversion (no Firebase, no React)
pages/                     one folder per page in section 1
components/                DataTable (with heatmap columns), PlayerFilters (status and tags), PlayerName, AttrValue
```

The column chooser remembers hidden columns per table in the browser's local storage, under
`fmassman.hiddenColumns.<table>`.

`calc/` and `import/` stay free of Firebase and React so they can be tested as plain functions,
the role `fmassman.Shared` plays today. Pages never call Firestore directly. They go through
`data/`, the way FM26 pages go through typed services.

## 8. Repository layout

The .NET projects stay until the GCP version is live. After that they are removed with the
Azure workflow (CLAUDE.md, cloud move).

```
/                         existing .NET solution (until removed)
package.json              firebase-tools, rules tests, scripts (emulators, deploy)
firebase.json             hosting (web/dist, SPA rewrite, headers), firestore, emulators
.firebaserc               project alias
firestore.rules
firestore.indexes.json    empty at first: every query is a whole-collection read
tests/rules/              security-rules tests
scripts/                  with-jdk.mjs (points JAVA_HOME at the portable JDK)
web/                      the React app (own package.json)
.github/workflows/        ci.yml, deploy.yml
.github/dependabot.yml
```

Plain folders, each with its own `package.json`, not npm workspaces. Workspaces save a little
install time but add a layer that rarely pays off with two packages.

Hosting config: rewrite every path to `/index.html`. Send `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, and a Content Security Policy that allows
Firebase Auth and Firestore. The CSP is a strict list, enforced from the first deploy (owner,
2026-12-02): the site itself plus the Google hosts that sign-in and Firestore use. The value is
in `firebase.json` and is checked in production after each change.

## 9. Local development with the Firebase emulators

Decided: emulators run directly on the home machine. Here is how.

- **JDK.** A portable JDK unzipped to a folder outside the repo, for example
  `C:\Tools\jdk-21`. The path is set once in a git-ignored `tools.local.json` at the repo root
  (`{ "jdk": "C:\\Tools\\jdk-21" }`). It holds only that path, no secrets. It is not a `.env`
  file, so Claude can read it when troubleshooting (CLAUDE.md never reads `.env` files). The
  Firebase docs list JDK 11 or newer
  ([emulator install](https://firebase.google.com/docs/emulator-suite/install_and_configure)).
  Recent firebase-tools releases may need a newer JDK, so the version is confirmed against the
  pinned firebase-tools at install time. JDK 21 (Temurin) is the likely pick. Installing it needs
  the owner's approval.
- **Firebase CLI.** `firebase-tools` as a root devDependency, run with `npx firebase` or npm
  scripts, never installed globally. Emulator jars are cached under the user profile
  (`~/.cache/firebase/emulators`).
- **Scripts.** `scripts/with-jdk.mjs` sets `JAVA_HOME` and `PATH` for the child process only and
  runs the command, so nothing changes system-wide.
  - `npm run emulators`: Auth and Firestore emulators plus the Emulator UI, with
    `--import=./emulator-data --export-on-exit`. `emulator-data/` is git-ignored.
  - `npm run dev`: the Vite dev server in `web/`. In dev mode the app connects to the emulators.
    The Auth emulator offers a fake Google sign-in, so production accounts are never used
    locally.
  - `npm test`: Vitest in `web/` under `firebase emulators:exec` with the Auth and Firestore
    emulators (`npm run test:web`), then the rules tests the same way (`npm run test:rules`).
    Data tests sign in to the Auth emulator as the owner, so they also go through the real
    `firestore.rules`. Tests that don't touch Firestore, such as
    `npm test --prefix web -- roleFit`, still run without the emulators.
- **Seed data.** Import the sample CSVs through the app's own Import page against the emulator.
  That also exercises the import. The sample files are not copied into the repo; tests use a few
  trimmed rows saved as fixtures.
- **Production is never the default.** In development mode the app always connects to the
  emulators. That is decided in code by Vite's mode, not by a `.env` setting, so `npm run dev`
  can never point at live data by accident. The app uses no `.env` files: the Firebase web
  config is public and lives in a committed source file (section 3).

## 10. CI/CD

**ci.yml**, on every pull request and every push to main: `npm ci` (root and `web/`), typecheck,
Vitest, build, then the rules tests in the emulator (`actions/setup-java` with Temurin). This
check gates Dependabot PRs as well.

**deploy.yml**, on push to main, after the CI job passes: sign in to Google Cloud, then
`firebase deploy --only hosting,firestore:rules,firestore:indexes`. That is the whole deploy:
there is no server code.

**How GitHub Actions signs in to Google Cloud (D7, decided by the owner 2026-11-29): Workload
Identity Federation.**
- Why it matters: deploying includes the Firestore rules, so the deploy credential can open the
  data. It should not be a long-lived key.
- How it works: each run gets a short-lived GitHub token stating the repo, branch and workflow.
  Google trusts it only for `HawkeyeGK/fmassman` on `main`, and exchanges it for an access token
  of about an hour, acting as a deploy-only service account. GitHub stores no secret, only the
  pool and service account names.
- Workflow: `google-github-actions/auth` (with `id-token: write`), then the Firebase CLI deploy.
  The Firebase team's Hosting action is documented with a key, so it is not used.
- One-time setup, about six `gcloud` commands, each approved by the owner through the hook:
  - a deploy service account with only the roles the deploy needs (Hosting, Firestore rules and
    indexes);
  - a workload identity pool, and a GitHub provider whose condition limits it to this repo and
    branch;
  - the binding that lets that provider act as the service account.
  The exact roles and commands are written out at setup and recorded in docs/INFRASTRUCTURE.md.
- Considered and not chosen: a service-account key in a GitHub secret (never expires, works
  from anywhere, and the guard hook refuses key commands), and deploying by hand from the home
  machine (breaks "merge to main deploys").

**PR previews (D8, decided by the owner 2026-11-29): none.** Testing happens in the emulators. A
preview channel would read and write the production database, which is already ruled out for
write tests. The merge checklist becomes: every CI check passed, plus the owner's check in the
emulators. CLAUDE.md needs a matching edit (section 13). Considered and not chosen: Firebase
Hosting preview channels per PR.

**Dependabot.** `npm` for `/` and `/web`, plus `github-actions`. Monthly.
Each ecosystem's minor and patch updates are grouped into one PR. Major versions are ignored and
handled in the yearly upgrade session, so breaking upgrades are never mixed into the monthly PR.
CI gates every update.

**Cutover order** (matches CLAUDE.md, cloud move; reordered by the owner 2026-12-01 so the
Azure site is never redeployed). The Azure workflow runs on every push to main and on every pull
request to main, so the first change to reach main removes it.
1. Tag `fm26-final` on the commit the Azure site serves (origin/main, `988dc65` on 2026-12-01).
   Pushing a tag does not run the Azure workflow, which only watches the main branch.
2. A PR from `fm27-design` (the design and document commits, already pushed) with one more
   commit that deletes `.github/workflows/azure-static-webapp.yml`. GitHub reads workflows from
   the commit it is running for, so neither the PR nor its merge should start the Azure job.
   Before merging, look at the PR's checks: there should be none, because the repo has no other
   workflow. If an Azure job appears, stop. This PR is the one exception to "every check passed"
   in CLAUDE.md, because there is nothing to check yet. From this merge until step 6, nothing
   deploys from main.
3. Golden fixtures (section 5) on a branch `fm26-golden` cut from the tag. Build and test with
   `dotnet build fmassman.sln` and `dotnet test fmassman.Tests/fmassman.Tests.csproj`. The
   branch is pushed for the record and never merged; the fixture file is copied into the step 5
   PR.
4. GCP project setup by the owner, or by Claude with approval for each command: Firebase
   project, Firestore in us-central1 with PITR on, Google sign-in, and the budget (section 11).
   Done 2026-12-01 (docs/INFRASTRUCTURE.md). Workload Identity Federation moved to step 6 (owner,
   2026-12-01), so its roles are proven by a real deploy.
5. Before that PR: the owner updates the five agents in `.claude/agents/` (build-validator,
   code-review, qa-agent, security-data-review, deployment-validator) from .NET and Azure to the
   FM27 stack. Claude drafts them in `.claude/agents-draft/`; the owner copies them in. Then a
   PR that adds the web app, emulator setup, CI and the golden fixture file. It is the first PR
   with checks.
6. First, set up Workload Identity Federation (the deploy service account, pool, provider and
   binding) and record the roles and commands in docs/INFRASTRUCTURE.md. Then a PR that adds the
   deploy workflow. The provider trusts main only, so merging that PR is the first deploy and
   proves the roles (owner, 2026-12-02); a missing role is added and the job re-run. The guard
   hook refuses IAM bindings, so the owner runs those. Done 2026-12-02: PR #84, first deploy
   run 46925822693, sign-in checked in production. From then on, main deploys to GCP, and the Azure site
   keeps serving its last build. Remind the owner, before this PR, to update the guard hook for
   GCP: `firebase deploy` asks first, `firebase firestore:delete` and other destructive Firebase
   commands are refused, and the `func start` and `az` rules can go once Azure is retired.
   Claude drafts the change in `.claude/hooks-draft/`, and the Blocks paragraph in CLAUDE.md
   changes with it.
7. Feature PRs (import, pages, Squad Boards).
8. The DNS move at Porkbun when FM27 is complete. Removing the .NET code comes after that, in
   one PR that also rewrites ARCHITECTURAL_CONTEXT.md from this document, deletes this file, and
   updates every link to it (in CLAUDE.md, the docs, the agents, `ci.yml`, `firestore.rules` and
   code comments).

## 11. Secrets, logging and cost alerts

**Secrets.**
- The browser has no secrets. The Firebase web config is public by design (section 3).
- Deploys use Workload Identity Federation, so GitHub holds no Google key (D7).
- There is no server, so there are no server secrets and no Secret Manager.
- The owner's email in the rules is not a secret and is already public (D2).

**Logging** (issue #79).
- Browser: errors are shown on screen in plain language with the Firestore error code. There is
  no separate error-log service. Each import leaves an `imports` record with counts and skipped
  rows, which is the useful history.
- There is no server code to log. Deploy logs are in the GitHub Actions run.
  docs/INFRASTRUCTURE.md "Reading the logs" records where each of these is found.
- Firestore usage (reads, writes, rule denials) is visible in the Firebase console's usage page.

**Cost alerts.** A Cloud Billing budget on the project at $10 a month, emailing the owner at 50%,
90% and 100% of actual spend and at 100% of forecast spend. A budget alerts and does not cap
spending. An automatic cap (a function that turns off billing) is left out: at this usage it
adds risk without real benefit. With no server, the only paid items are Firestore use beyond the
free tier and PITR storage.

## 12. Squad Boards (replaces Miro; decided by the owner 2026-11-30)

**The need.** A way to lay out colour-coded player cards and drag them into shapes: squad depth by
position, competition registration lists, matchday squads and the like. Not a pitch. Miro was
chosen in FM26 because it was the easiest path then, not as a requirement.

**Why built in rather than Miro.** Checked against the current Miro API on 2026-11-30:
- Miro needs a client secret for sign-in and token refresh (access tokens last about an hour,
  refresh tokens 60 days and rotate), and blocks browser calls to its API, so Miro would need a
  Cloud Run service, Secret Manager, an OAuth flow and push or sync code.
- Cards in Miro are copies that go stale between pushes. Built-in cards are drawn from the
  player's latest data every time, so nothing needs pushing or syncing.
- Without Miro, FMAssman has no server code at all: a static site plus Firestore.
- Considered and not chosen: keeping Miro (Cloud Run, OAuth, app cards); embedding an
  open-source whiteboard (Excalidraw, tldraw), which adds a large dependency and drawing tools
  the owner does not need; other SaaS whiteboards, which have the same shape as Miro.
- A clickable prototype (24 sample players, two boards) confirmed the approach with the owner.

**Behaviour (first version).**
- A save has any number of boards, each with a name, for example "Squad depth" and
  "Registration".
- A free canvas, not a pitch. Pan by dragging empty space, zoom with the wheel or buttons, and
  Fit to show the whole board. Cards snap to a grid, which can be turned off.
- A side list shows the Roster and Scouted players not yet on the board, with the tag filter
  and name search. Dragging a player from it onto the board adds a card. A player can be on several
  boards, once per board.
- Cards move by dragging. Several can be selected (Shift-click or Shift-drag a box) and moved
  together. Removing a card returns the player to the side list; this needs a visible button or
  menu as well as the Delete key.
- Headings: free text placed anywhere on the board, added by double-clicking empty space and
  renamed by double-clicking.
- Each card shows the position-group colour strip and badge, the name (coloured by status, section
  7.1), a few fields, and the player's tags. Each board chooses what its cards show: best
  roles with scores ("±" where uncertain), contract and playing time, or registration (age,
  positions). Cards follow section 7.1.
- Pan and zoom are remembered per board in the browser only, so moving around never writes to
  Firestore.

**Data.**

```ts
interface Board {                 // saves/{saveId}/boards/{boardId}
  name: string;
  order: number;                  // tab order
  cardView: 'roles' | 'contract' | 'registration';
  snap: boolean;
  cards: Record<string, { x: number; y: number }>;       // key: player uniqueId
  headings: { id: string; text: string; x: number; y: number }[];
  updatedAt: Timestamp;
}
```

- The save's boards are read once, when the Boards page first opens in a session (one read per
  board), and the players come from the in-memory store. A drop, a
  heading edit or a removal is one write, sent once the drag ends. A board of a few hundred cards
  is a few tens of KB, well under the 1 MiB limit.
- Deleting a player also removes their card from every board in the save.
- Moving a player to Released or Scouted Cuts removes their card from every board in the save
  (BUSINESS-RULES section 7). The save's boards are read (a few reads) and the status change and
  card removals are written in one batch. A player who returns goes back to the side list.
- The existing security rule for everything under a save covers boards.

**Settled for the build (owner, 2026-12-04).**
- No drag or pan-zoom library: pointer events and one CSS transform, as in the prototype.
- Card fields: the per-board choice of three views. Roles: Best in and Best out by the Roster's
  rule, with score and "±". Contract and playing time: salary, expiry (amber within a year),
  playing time with Loan. Registration: age and positions.
- Chips on every card: derived chips first, worked out from player data and never stored ("No
  contract", and "Expiring" for a contract ending within a year of the save's latest in-game
  date), in amber; then the player's unarchived tags in tag order, in grey. No under-21 chip.
- The side list shows Roster and Scouted (both on) and the tag filter starting on the default
  tags, with name search, sorted by last name.
- Removing: the Delete key, or the Remove from board button, which acts on the selection.
- Each card is its own field in `cards`, so a write changes only the cards it names; headings are
  written as the whole list. The last write wins if two tabs edit one board's headings at once,
  which is accepted for one user.
- A card whose player is no longer in the save is not drawn.

**Open (not blocking).**
- Tag colours: not in the Tags page (owner, 2026-12-02); can be added later as a field on `Tag`.
- Derived tags needing fields not yet captured: EU citizen and homegrown (nationality and club
  history; BUSINESS-RULES, Undecided).
- Undo, multi-board actions (copy a board), and grouping frames: later, as the feature grows.

Issues #75, #76 and #77 (Miro scaling, bulk sync, unrostered handling) are made unnecessary by
this design. Closing them is the owner's call.

## 13. Edits to other documents

Done. The owner made the CLAUDE.md edits (commits 4963f6e and 1070bc3). The BUSINESS-RULES and
INFRASTRUCTURE edits were approved one at a time and committed on 2026-12-01 (fa6f3f7). The
agents in `.claude/agents/` and the guard hook change at cutover steps 5 and 6 (section 10).

## 14. Other decisions (decided by the owner 2026-11-29)

**Total attributes on the roster (D9).** FM26 adds up whichever attribute groups the screenshot
had. FM27 has all 47 for everyone, so the totals are fixed by player type:
- Outfield players: the 36 non-goalkeeping attributes (10 technical, 4 set pieces, 14 mental,
  8 physical).
- Goalkeepers: the 11 goalkeeping attributes plus First Touch and Passing, 14 mental and
  8 physical (35), the groups FM26 summed for goalkeepers.
- Ranges use their derived value, and a total built on ranges shows "±" like any other score.
- Considered and not chosen: summing all 47 for everyone.

**The roster's default filter (D10; statuses updated by the owner 2026-12-01).** FM26 shows a
player only when they have a selected tag, so an untagged player never appears, and imported
players often have no tag. FM27:
- A status filter (Roster, Released, Scouted, Scouted Cuts), starting on Roster and Scouted.
- A tag filter where no tags selected means any tag. It starts on the default tags if any
  exist, otherwise on none.
- The Role Matrix and Role Pairs pages use the same two filters.
- Considered and not chosen: keeping FM26's rule and having Import tag every player.

**GCP project id (D11).** `fmassman` if it is free, otherwise `fmassman-app`. Project ids are
global and permanent, and Firebase uses the id for the `*.web.app` address. It is checked and
chosen at project setup.

**Deleting a save (D12).** Not in the app at first. Saves can be created and renamed. Deleting
one removes every player and their history, so it goes through `/data-change` with a dry-run
count. Considered and not chosen: a Delete button with typed confirmation.

Still open in BUSINESS-RULES and not blocking the build: whether the calculation approach
changes after experimenting, and extra fields (nationality, star ratings).

**Not verified while drafting** (to check during the build):
- The JDK version current firebase-tools needs.
- How the export shows a player who is on loan (section 4).
- Firestore offline cache billing on re-query (section 2).
