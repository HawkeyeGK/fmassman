# CLAUDE.md

Guidance for Claude Code in this repository. Architecture detail is in
ARCHITECTURAL_CONTEXT.md. Intended behavior is in docs/BUSINESS-RULES.md. Page design is in
docs/UI-DESIGN.md. Where things run is in docs/INFRASTRUCTURE.md.

## Environment
Windows with PowerShell. Use PowerShell syntax, not Bash.

    npm ci; npm ci --prefix web
    npm test                    # Vitest, then the security-rules tests in the emulators
    npm test --prefix web -- roleFit   # one test file by name
    npm run emulators           # Auth and Firestore emulators with the Emulator UI
    npm run dev                 # Vite dev server, connected to the emulators

The emulators need the portable JDK; the npm scripts point JAVA_HOME at it for their own
process only. npm run dev runs only against the emulators. No local setting points at
production. Project layout is in ARCHITECTURAL_CONTEXT.md.

These commands work from cutover step 5, when the web app is added. Until then the repo has
only the .NET code: dotnet build fmassman.sln and dotnet test fmassman.Tests/fmassman.Tests.csproj.

Hosting is Firebase Hosting. Nothing deploys from main until cutover step 6 in
docs/FM27-DESIGN.md; from then on a merge or push to main deploys to production. There is no
staging site and there are no PR previews: I am the only user. Test in the emulators.
Sessions start and stop the emulators and the dev server themselves (the local-check skill);
I don't need to start them.

## Cloud move (Azure to GCP)
The app is moving from Azure to Google Cloud as part of the FM27 upgrade.
- docs/INFRASTRUCTURE.md records each fact under the cloud it belongs to. Say which cloud a
  command, setting or resource is for.
- The last .NET version is tagged fm26-final. The Azure deploy workflow is removed at cutover
  step 2, so the Azure site keeps serving that version and nothing redeploys it. main deploys
  to GCP from cutover step 6, and the .NET code is removed after the DNS move. Don't delete the
  Azure resources themselves until I say to retire Azure; the Azure site stays up as a reference.
- The GCP services are decided and listed in docs/INFRASTRUCTURE.md (Google Cloud) and
  docs/FM27-DESIGN.md. Adding a GCP service that isn't listed there, or swapping one, is an
  architecture decision. Ask me, with options, before choosing.

## Workflow
- Read the code you will change and its callers first. Say what you found.
- Change only what the task needs.
- If you find something outside the task, stop and tell me. I decide whether to fix it
  in this session or file a GitHub Issue. Draft the issue for me to approve.
- Decide implementation details yourself and explain the choice in your summary: naming,
  syntax, code structure inside a file, how to use a library.
- Ask me before decisions that shape the system or what users see: architecture and
  structure, new patterns, new dependencies or technologies, data model changes, and UI
  and UX choices such as icons, labels, layout and flow. Give two or three options, your
  recommendation, and the tradeoffs in plain language.
- Ask me about intended behavior when docs/BUSINESS-RULES.md doesn't answer it.
- When troubleshooting a failure, read 'Reading the logs' in docs/INFRASTRUCTURE.md first.

## Git
- Code changes go on a branch with a pull request. The PR targets main, or `release/<name>` when
  the work is part of a bundle agreed before building (the plan-delivery skill). Never push code
  to main.
- Changes that only add or edit documents may be committed straight to main. Ask before pushing.
- When a build is done, report and wait. I choose how it finishes, and you follow the finish skill:
  - **auto**: run the checks, then commit, push, open the PR and merge it if everything passes.
  - **review**: run the checks, open the PR, leave the app running locally and wait for me.
  - **hold**: run the checks, report, and wait for my instructions.
  My choice of mode is my approval to commit, push and open the PR, and in auto mode to merge.
  Without a mode, don't commit until I say the change is what I want or ask for a checkpoint.
- Even in auto mode, stop and ask me (hold) when a change touches firestore.rules, firebase.json
  or the workflows, changes the data model or a stored document's shape, edits
  docs/BUSINESS-RULES.md, CLAUDE.md, the agents or the skills, leaves a review finding of medium
  or above, or when any check fails or could not run.
- Before opening a PR:
  1. Build and test through the build-validator agent. No new failures beyond the failures
     already tracked in open issues.
  2. Run the code-review agent. Also run security-data-review when the change touches
     sign-in, firestore.rules, live-data writes, secrets or the CSV import. Fix critical and
     high findings. Stop after about three rounds and report what is unresolved in plain
     language.
  3. Run the local-check skill for any change to web/, firebase.json or firestore.rules.
  4. Give me a summary: what changed, why, what could go wrong, what was tested.
- Group related changes into one commit unless I say otherwise. Reference the issue in the commit
  message when one exists (Closes #N or Refs #N). Stage files by name. Do not use git add . or
  git add -A.
- After opening or updating a PR, wait for its checks to finish before reporting or merging. "No
  checks reported" means not started, not passed. Never merge with a check failed or unfinished.
  Merge with gh pr merge --squash --delete-branch.
- One delivery session at a time works in this checkout. A session may run subagents in parallel
  inside its own work.
- After a PR is merged into main (I say so, or you merged it):
  1. Verify the PR is MERGED and the local tip matches its head (gh pr view <number> --json
     state,headRefOid); if either fails, stop and tell me.
  2. Switch to main (if not already on it) and pull with --ff-only. Delete the local branch only
     if it still exists. Show git status. Stage and commit nothing.
  3. Wait for the Deploy run of the merge commit to finish, then run the deployment-validator
     agent and report its verdict and checklist. Do this every time, without being asked.


## Bugs
- Write a failing test first.
- Run the tests on the unchanged code before editing, without stashing my work.

## Business rules
- docs/BUSINESS-RULES.md is the intended behavior. Where code disagrees, the code is the bug.
- Page layout, labels, colors, column choices and starting settings are design, not rules. They
  are in docs/UI-DESIGN.md. Ask me before changing them, as for any UI choice; once I agree,
  update that document in the same pull request. A difference between it and the code is not a
  bug and needs no issue.
- Don't add to the business rules for a UI decision. Propose a rule only for behavior that would
  be a bug if it changed.
- Read the relevant section before changing import, attribute, role-fit, tactic or tag code.
- Before changing code in an area it covers, check open GitHub issues and their comments for that area.
- If code deviates from the rules and no issue exists, report it. Do not fix it silently.
- Don't edit docs/BUSINESS-RULES.md unless I ask. Propose changes and I decide.

## Docs
When a change alters architecture, the data model, infrastructure or business rules, propose
the matching doc edit in the same change. I approve doc edits. One home per fact: rules in
CLAUDE.md and BUSINESS-RULES, page design in docs/UI-DESIGN.md, architecture in
ARCHITECTURAL_CONTEXT, infrastructure in docs/INFRASTRUCTURE.md, status in GitHub Issues.

## Data (Firestore, the project's (default) database)
- The browser reads and writes Firestore directly, only through web/src/data. Collections
  and document shapes are in ARCHITECTURAL_CONTEXT.md.
- Keep reads low: load a save's players once per session into the store, use one-time reads
  rather than live listeners, and don't build a page that reads every player's history
  without asking me.
- Dry-run first, report the counts, and wait for my approval.
- Use /data-change for any bulk or destructive data operation, and take a Firestore export to
  Cloud Storage first.
- Never write to live data without my explicit approval. Local runs and tests use the
  Firebase emulators only.

## Security
- firestore.rules is what protects the data: it allows my Google account and nothing else.
  Any change to firestore.rules is a security change and needs matching rules tests.
- There is no server code: the browser talks to Firestore directly. A change that adds any
  server code is an architecture decision; ask me first.
- No secrets in code, logs or docs. Deploys use Workload Identity Federation; never create a
  service-account key. The Firebase web config is public by design and is not a secret.
- Error messages must never include secrets, keys or tokens.

## Tests
- Vitest for code, and @firebase/rules-unit-testing against the Firestore emulator for the
  security rules. Plain expect assertions. Name tests functionName_ExpectedBehavior or
  functionName_ExpectedBehavior_WhenCondition, like the tests ported from FM26.
- Test data code against the Firestore emulator rather than mocking Firestore.
- New logic gets tests. Bug fixes get a regression test. Tests never touch production data.

## Dates and models
- Times the app records (created, updated, imported) use Firestore serverTimestamp(), never
  the browser clock. In-game dates are ISO yyyy-mm-dd strings and are never converted through
  the local time zone.
- Types for stored documents live in web/src/data. web/src/calc and web/src/import do not
  import Firebase or React.

## Common AI mistakes here
- Changing error handling nobody asked about.
- Calling methods that do not exist; check they exist first.

## Never
- Force-push, git reset --hard, or skip commit checks (--no-verify).
- Push code to main.
- Delete Azure or Google Cloud resources.
- Read .env files.

## Blocks, hooks and permissions
A PreToolUse hook refuses destructive Azure and Google Cloud commands (including turning off Firestore delete protection and any gcloud IAM policy change, which I run myself), credential, key, token and secret access, live-site writes, history-destroying git, edits to hooks and settings, and attempts to turn the hooks off. It asks first for non-GET `az rest` and `gh api`, gcloud commands that create or change something, `func start`, deploys, a push that names main or master, and any `gh pr merge`. Details and rule ids are in `.claude/hooks/guard.ps1`.

- When a command is refused, report the rule to me. A refusal from a hook, a deny rule or the permission classifier is final for that action: tell me which one it was and what you were trying to do. If the task can be done another way that does not need the blocked action, do that. Never retry the blocked action in another spelling or form, and never try to disable, edit or work around a hook.
- Hooks and settings files are changed only by me, by hand. To propose a rule change, put a draft in `.claude/hooks-draft/` and say which files to copy; I copy them in and run `Register-Hook.ps1`.
- The hook is a guardrail against careless commands, not a sandbox. It does not parse commands, so disguised forms get through.
- I choose the permission mode; you cannot change it. Never suggest Bypass permissions mode, and never ask me to switch modes to get past a block.
- If I deny a prompt, stop and report. Do not look for another way to get the same effect.
- Edits to instruction files, hooks and settings can be blocked in Auto mode. If one is, tell me which file and what change you wanted; I will switch modes or make it myself.
