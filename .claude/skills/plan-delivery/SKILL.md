---
name: plan-delivery
description: For the coordinating session - split a change into pull requests with the owner, decide up front whether they ship separately or as one bundle, start one delivery session at a time with the right branching, and ship a bundle as a single deploy. Use when a change needs more than one PR, or when the owner says to start, track or ship a bundle.
---

# Plan delivery

You coordinate; delivery sessions build. You do not write the feature code yourself. Use
PowerShell syntax.

## 1. Plan with the owner

1. Agree the change and read what it touches (CLAUDE.md, Workflow).
2. Split it into PRs. For each: scope, files or area, what done looks like, its tests, and which
   earlier PRs it needs.
3. Decide with the owner, before anything is built, how they reach production:
   - **Separately**: each PR targets `main` and ships on its own when finished.
   - **As a bundle**: the PRs only make sense together, so they go to production in one deploy.
   Record the decision in your plan; it sets each session's branching.

## 2. Start delivery sessions, one at a time

Delivery sessions run one after another in this checkout, never at the same time: they would
switch branches under each other and clash on the emulator ports. A session may use subagents
in parallel inside its own work.

Start each with `start_session` ("user_asked" once the owner has agreed the plan), context
"fresh", `use_worktree: false`, and a Sonnet model unless the owner says otherwise. The brief
gives the scope, files, done criteria and tests from the plan, and:

- **Separately:** branch from an up-to-date `main`; the PR targets `main`.
- **Bundle:** branch from `release/<name>`, pulled up to date; the PR targets `release/<name>`.
- Read CLAUDE.md; when the build is done, report and wait for the owner to choose a `finish`
  mode (auto, review or hold); use the `local-check` and `finish` skills.

Start the next session only when the previous one has finished: merged, or merged into the
release branch. Relay each session's questions and results to the owner in a line or two.

## 3. A bundle

**Start it** (before the first delivery session):

1. `git switch main; git pull --ff-only`
2. `git switch -c release/<name>` and `git push -u origin release/<name>`.

Each PR in the bundle is finished with the `finish` skill and squash-merged into the release
branch. Nothing deploys. CI runs on those PRs as on any other.

**Ship it** when the owner says so:

1. Bring the release branch up to date: `git switch release/<name>; git pull --ff-only`, then
   `git fetch origin` and `git merge origin/main`. Resolve conflicts, commit the merge, push.
   Never rebase or force-push.
2. Check the combined result: build and test (build-validator), the code-review agent on
   `git diff origin/main...release/<name>` (plus security-data-review if any PR needed it), and
   the `local-check` skill across everything the bundle changed.
3. Open one PR from `release/<name>` to `main` listing the bundled PRs, wait for its checks,
   and report to the owner. The safety triggers in the `finish` skill apply to the bundle as a
   whole.
4. On the owner's "merge it": `gh pr merge <n> --squash --delete-branch` (one deploy), then the
   `finish` skill's section 5: after-merge steps, wait for the deploy, deployment-validator.

## 4. Report

Keep the owner's view short: the plan (PRs, order, separately or bundled), which session is
working, what each finished with, and what is next.
