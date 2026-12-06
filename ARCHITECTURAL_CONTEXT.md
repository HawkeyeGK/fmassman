# Architectural Context - FMAssman

How FMAssman is built. Intended behavior is in docs/BUSINESS-RULES.md; page design is in
docs/UI-DESIGN.md; where it runs is in docs/INFRASTRUCTURE.md; rules for working in the repo are
in CLAUDE.md. Written 2026-11-29 from
the code on main (commit 988dc65). Replaces ARCHITECTURE.md and PROJECT_CONTEXT.md.

This describes the FM26 .NET system on Azure, which stays in the repo, frozen, until cutover
step 8. The FM27 architecture, including the Firestore collections and document shapes, is in
docs/FM27-DESIGN.md until then. At step 8 the .NET code is removed, this file is rewritten from
the design, and FM27-DESIGN.md is deleted (owner decision, 2026-12-01).

Built so far for FM27 (cutover step 5, PR #83, step 6, and step 7 PRs A to K):
- `web/`: the React, Vite and TypeScript app. `src/calc` holds the calculations ported from
  Shared, tested against the golden fixture, the personality and playing-time ranks, the heatmap
  colour scale, and the first/last name split; `src/import` parses squad and shortlist exports with Papa Parse into
  imported players and skipped rows, without Firebase or React, tested against sample exports in
  `src/import/__fixtures__`; `src/data` connects to Firebase, checks access, and holds the
  stored-document types, saves, players, roles, tags, boards and imports modules, the import plan, the
  player, player edit, roles, tag and board write checks, and the in-memory store (tested against the emulators);
  `src/components` holds the shared table (TanStack Table, with name search, an optional column
  chooser and heatmap columns), the player name cell, the position group dropdown, and the
  status and tag filters; `src/auth` handles Google sign-in; the Roster, Role Matrix, Role Pairs,
  Player Details, Player Tags, Boards, Saves, Roles, Tags and Import pages are built. Boards has
  no drag or pan-zoom library: `src/pages/boards` holds the board maths (snap, zoom, Fit, box
  selection) and the fixed board card's content as plain functions, and the canvas handles pointer events itself.
- `firestore.rules` and `tests/rules/`: owner-only access, tested in the Firestore emulator.
- `firebase.json`, `.firebaserc`, `scripts/`: Firebase config, the emulator and JDK scripts and
  the post-deploy smoke test (tested in `tests/scripts/`).
- `.github/workflows/ci.yml` and `.github/dependabot.yml`: CI and dependency updates.
- `.github/workflows/deploy.yml`: deploys Hosting and the Firestore rules and indexes after CI
  passes on main, then smoke-tests production.

## 1. System Overview

FMAssman is a single-user helper for Football Manager. It stores the owner's players and their
attributes, calculates derived attributes and role suitability, and shows the squad by role,
position, tag and tactic. It can push a player to a Miro board.

| Project | Type | Purpose |
|---|---|---|
| `fmassman.Client` | Blazor WebAssembly (.NET 8) | UI, view models, typed HTTP services |
| `fmassman.Api` | Azure Functions, isolated worker (.NET 8) | HTTP functions, Cosmos repositories, Blob storage, OpenAI and Miro calls |
| `fmassman.Shared` | Class library (.NET 8) | Domain models, repository and service interfaces, calculation logic (`PlayerAnalyzer`, `RoleFitCalculator`), `roles.json` |
| `fmassman.Tests` | xUnit test project (.NET 8) | Unit tests for Shared logic and Api helpers |

Data flow today: the owner uploads a screenshot of a player profile; `UploadPlayerImage` stores
it in Blob storage, sends it to OpenAI (`gpt-4o`) to read the attributes, and saves a
`PlayerImportData` document. The client reads the roster and runs the calculations in the
browser through Shared.

The FM27 rework replaces screenshot reading with CSV exports from the game (decisions so far
are in docs/BUSINESS-RULES.md section 2). The hosting is moving from Azure to Google Cloud
(docs/INFRASTRUCTURE.md).

## 2. Data Schema (Cosmos DB)

Database `FMAMDB` on the serverless account named in docs/INFRASTRUCTURE.md. Every container is
partitioned on `/id` (confirmed with a read-only container listing on 2026-11-29).

| Container | Document type | id | Written by |
|---|---|---|---|
| `Players` | `PlayerImportData` | the player's name (`PlayerName` serialized as `id`) | `CosmosRosterRepository` |
| `Roles` | `RoleDefinition` | role id, for example `inpossession-striker-deep-lying-forward` | `CosmosRoleService` |
| `tactics` | `Tactic` | GUID | `CosmosTacticRepository` |
| `tags` | `TagDefinition` | GUID | `CosmosTagRepository` |
| `positions` | `PositionDefinition` | GUID | `CosmosPositionRepository` |
| `settings` | `MiroTokenSet` | `miro_tokens` (one document) | `CosmosSettingsRepository` |

- Container names come from `CosmosSettings` (Shared) for Players, Roles and tags; the tactics,
  positions and settings repositories hard-code theirs and create the container on first use
  (`CreateContainerIfNotExistsAsync`).
- `PlayerImportData` holds identity (name, date of birth, height), `TagIds`, `PositionId`,
  `MiroWidgetId` and one `PlayerSnapshot`: game date, personality, playing time, loan status,
  age, transfer value range, wage, contract expiry, and the attribute groups Technical,
  SetPieces, Mental, Physical and Goalkeeping (Goalkeeping is set only for goalkeepers).
  There is no attribute history: a new import replaces the snapshot.
- Because the player's name is the id, two players with the same name collide, and renaming a
  player means a delete and a new document.
- `RoleDefinition` has a `pk` property fixed to `RoleConfig`, but the container is partitioned
  on `/id` and the code passes the id as the partition key.
- Blob storage: container `raw-uploads` holds uploaded screenshots.

## 3. API Contract

All functions are HTTP triggers with route prefix `api` (`host.json`). Callers are protected by
`fmassman.Client/wwwroot/staticwebapp.config.json`, not by function keys: SWA matches routes in
file order, so `/api/miro/*` is open to anyone and every other `/api/*` route needs the `admin`
role. Functions marked `AuthorizationLevel.Function` are not called with a key; the managed
Functions host in Static Web Apps does not enforce function keys (unverified, but the client
sends no key and the calls work).

| Function | Method and route | Notes |
|---|---|---|
| GetRoster, GetPlayer | GET `roster`, `roster/{playerName}` | |
| SaveRoster | POST `roster` | upserts one or more players |
| DeletePlayer | DELETE `roster/{playerName}` | |
| UpdatePlayerTags | PATCH `roster/{playerName}/tags` | |
| UpdatePlayerPosition | PUT `roster/{playerName}/position` | |
| UploadPlayerImage | POST `UploadPlayerImage?gk=` | screenshot to Blob, OpenAI extraction, save |
| GetImageSas | GET `images/sas/{fileName}` | 10-minute read-only SAS for one blob in `raw-uploads` |
| GetRoles, SaveRoles, ResetRoles | GET/POST `roles`, POST `roles/reset` | reset reloads `roles.json` |
| GetTactics, SaveTactic, DeleteTactic | GET/POST `tactics`, DELETE `tactics/{id}` | |
| GetTags, SaveTag, DeleteTag | GET/POST `tags`, DELETE `tags/{id}` | delete is refused (409) while any player has the tag |
| GetPositions, UpsertPosition, DeletePosition | GET/POST `positions`, DELETE `positions/{id}` | |
| TestInPositions | GET `positionstest` | diagnostic |
| MiroLogin | GET `miro/auth/login` | open route |
| MiroExchange | POST `miro/exchange` | open route; OAuth code for tokens, stored in `settings` |
| GetMiroBoardId | GET `miro/config/board` | open route |
| MiroPushPlayer | POST `miro/push/{playerId}` | open route; draws the player on the board |

## 4. Client (Blazor WebAssembly)

- Pages under `Components/Pages` and `Pages` (Miro). Razor pages do not call HttpClient
  directly; typed services in `Client/Services` do, with relative `api/...` paths, and are
  registered in `Client/Program.cs`.
- View models in `Client/Models` (`RosterItemViewModel`, `PlayerDetailsViewModel`,
  `PlayerEditorViewModel`, `RoleEditorViewModel`, matrix models).
- Sign-in: `SwaAuthenticationStateProvider` reads `/.auth/me` from Static Web Apps. `/login`
  rewrites to the Entra ID (AAD) provider. This is Azure-specific and must be replaced in the
  move.
- Styling: Bootstrap with the Slate theme (`wwwroot/css/bootstrap-slate.min.css`),
  `HeatmapColorScale` for attribute and score colors, QuickGrid for tables.

## 5. Development Constraints

- New feature layering: model and interface in Shared, repository in Api/Repositories and
  function in Api/Functions, typed service in Client/Services registered in Program.cs.
- Shared must not reference `Microsoft.Azure.Cosmos` or any other cloud SDK.
- Serialization: the Cosmos SDK uses Newtonsoft.Json, so stored models mark their id with
  `[JsonProperty("id")]` (Shared references Newtonsoft for this). HTTP bodies use
  System.Text.Json, configured case-insensitive in `Api/Program.cs`.
- Dependency injection everywhere; register new services and repositories in the matching
  `Program.cs`.
- `RoleFitCalculator` is static and holds the role list in a static cache (`SetCache`), filled
  by the role service: `ApiRoleService` in the browser, `CosmosRoleService` in the Api (used by
  `MiroPushPlayer`).

## 6. Calculation Logic (Shared)

- `PlayerAnalyzer.Analyze` returns `PlayerAnalysis`: derived attributes (Speed, DNA,
  AggressiveDefense, CautiousDefense, DirectAttack, PossessionAttack) as the average of their
  attributes over a maximum of 20, as a percentage to one decimal; Gegenpress as a weighted
  sum; and role fits for both phases.
- `RoleFitCalculator.Calculate(snapshot, phase)`: for each role in the phase, the sum of
  attribute times weight over 20 times the sum of weights, as a percentage to one decimal,
  sorted best first. Goalkeepers (snapshot has Goalkeeping) are scored only against
  Goalkeeper roles, everyone else never against them. A missing attribute counts as 0.
- Roles come from the `Roles` container; `roles.json` is the baseline used by reset.
  `generate_roles.py` and the two CSV files in Shared built `roles.json`.
- The rules these implement are in docs/BUSINESS-RULES.md section 3.

## 7. External Services

- OpenAI chat completions with `gpt-4o`, through the named HttpClient `OpenAI` (key from the
  `OpenAiKey` setting). Used only by `UploadPlayerImage`.
- Miro REST API through the named HttpClient `MiroAuth` (`https://api.miro.com/`), OAuth
  settings `MiroClientId`, `MiroClientSecret`, `MiroRedirectUrl`, board `MiroBoardId`.
- Application Insights packages are referenced and registered in `Api/Program.cs`; whether
  telemetry arrives is unverified (issue #79).

## 8. Cross-Project Dependencies

Client and Api reference Shared. Tests reference Shared and Api. Shared references
Newtonsoft.Json, Microsoft.Extensions.Logging.Abstractions and Microsoft.Extensions.Options.

## 9. Target Framework and Build Constraints

- All four projects target `net8.0`.
- Build: `dotnet build fmassman.sln`. Test: `dotnet test fmassman.Tests/fmassman.Tests.csproj`.
- The deploy workflow builds through the Static Web Apps action with app location
  `fmassman.Client`, API location `fmassman.Api`, output `wwwroot`. It does not run the tests.
- `swa-cli.config.json` (local SWA CLI) still says API version 6.0.
