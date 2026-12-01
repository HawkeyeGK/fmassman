# CLAUDE.md

Guidance for Claude Code in this repository. Architecture detail is in
ARCHITECTURAL_CONTEXT.md. Intended behavior is in docs/BUSINESS-RULES.md. Where things run
is in docs/INFRASTRUCTURE.md.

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

Hosting is Firebase Hosting. A merge or push to main deploys to production. There is no
staging site and there are no PR previews: I am the only user. Test in the emulators.

## Cloud move (Azure to GCP)
The app is moving from Azure to Google Cloud as part of the FM27 upgrade.
- docs/INFRASTRUCTURE.md records each fact under the cloud it belongs to. Say which cloud a
  command, setting or resource is for.
- The last .NET version is tagged fm26-final. After that, main deploys to GCP, and the
  Azure deploy workflow and .NET code can be removed. Don't delete the Azure resources
  themselves until I say to retire Azure; the Azure site stays up as a reference.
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
- Code changes go on a branch with a pull request to main. Merge only when I say so, using
  gh pr merge --squash --delete-branch, and ask before running it. Before asking to merge,
  run gh pr checks and tell me the result, and tell me what to check in the emulators. If any
  check failed, or I haven't said the emulator check is done, don't merge. Never push code to
  main.
- Changes that only add or edit documents may be committed straight to main. Ask before pushing.
- Don't commit until I say the change is what I want, or I ask for a checkpoint.
  Group related changes into one commit unless I say otherwise.
- Reference the issue in the commit message when one exists (Closes #N or Refs #N).
- Stage files by name. Do not use git add . or git add -A.
- Before opening a PR or pushing:
  1. Build and test. No new failures beyond the failures already tracked in open issues.
  2. Run the code-review agent. Also run security-data-review when the change touches
     sign-in, firestore.rules, the Miro service's routes, live-data writes, secrets, the CSV
     import or the Miro integration. Fix critical and high findings. Stop after about three
     rounds and report what is unresolved in plain language.
  3. Give me a summary: what changed, why, what could go wrong, what was tested.
- Ask before git push and again before gh pr create.
- After opening or updating a PR, wait for its checks to finish before reporting. "No checks
  reported" means not started, not passed. Never ask to merge before every check has finished
  and passed.
- After a PR is merged (I say so, or you merged it): verify the PR is MERGED and the local tip
  matches its head (gh pr view <number> --json state,headRefOid); if either fails, stop and
  tell me. Switch to main (if not already on it) and pull with --ff-only. Delete the local
  branch only if it still exists. Show git status. Stage and commit nothing.

## Bugs
- Write a failing test first.
- Run the tests on the unchanged code before editing, without stashing my work.

## Business rules
- docs/BUSINESS-RULES.md is the intended behavior. Where code disagrees, the code is the bug.
- Read the relevant section before changing import, attribute, role-fit, tactic or tag code.
- Before changing code in an area it covers, check open GitHub issues and their comments for that area.
- If code deviates from the rules and no issue exists, report it. Do not fix it silently.
- Don't edit docs/BUSINESS-RULES.md unless I ask. Propose changes and I decide.

## Docs
When a change alters architecture, the data model, infrastructure or business rules, propose
the matching doc edit in the same change. I approve doc edits. One home per fact: rules in
CLAUDE.md and BUSINESS-RULES, architecture in ARCHITECTURAL_CONTEXT, infrastructure in
docs/INFRASTRUCTURE.md, status in GitHub Issues.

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
- The Miro service on Cloud Run is the only server code. Any change to its routes or to how
  it checks sign-in is a security change.
- No secrets in code, logs or docs. The Miro client secret stays in Secret Manager. Deploys
  use Workload Identity Federation; never create a service-account key. The Firebase web
  config is public by design and is not a secret.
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
A PreToolUse hook refuses destructive Azure and Google Cloud commands, credential, key, token and secret access, live-site writes, history-destroying git, edits to hooks and settings, and attempts to turn the hooks off. It asks first for non-GET `az rest` and `gh api`, gcloud commands that create or change something, `func start`, deploys, a push that names main or master, and any `gh pr merge`. Details and rule ids are in `.claude/hooks/guard.ps1`.

- When a command is refused, report the rule to me. A refusal from a hook, a deny rule or the permission classifier is final for that action: tell me which one it was and what you were trying to do. If the task can be done another way that does not need the blocked action, do that. Never retry the blocked action in another spelling or form, and never try to disable, edit or work around a hook.
- Hooks and settings files are changed only by me, by hand. To propose a rule change, put a draft in `.claude/hooks-draft/` and say which files to copy; I copy them in and run `Register-Hook.ps1`.
- The hook is a guardrail against careless commands, not a sandbox. It does not parse commands, so disguised forms get through.
- I choose the permission mode; you cannot change it. Never suggest Bypass permissions mode, and never ask me to switch modes to get past a block.
- If I deny a prompt, stop and report. Do not look for another way to get the same effect.
- Edits to instruction files, hooks and settings can be blocked in Auto mode. If one is, tell me which file and what change you wanted; I will switch modes or make it myself.
