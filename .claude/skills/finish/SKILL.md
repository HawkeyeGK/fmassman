---
name: finish
description: Takes a built change from "done" to shipped or ready, in the mode the owner picks - auto (check, then ship to production if everything passes), review (check, then wait while the owner looks), or hold (check, then wait for instructions). Use when the owner says "finish", "finish auto", "finish review" or "finish hold" for a PR's work.
---

# Finish

The owner picks the mode when your build is done. Their message naming the mode is their
approval for the commit, the push and the pull request (CLAUDE.md, Git). Use PowerShell syntax.

| Mode | After the checks |
|---|---|
| auto | Merge and ship, unless a check fails or a safety trigger applies. |
| review | Stop with the PR open and the app still running locally, so the owner can look. |
| hold | Report and wait for instructions. |

If the owner did not name a mode, ask which one. Never pick it yourself.

## 1. Before anything is committed

These come from CLAUDE.md (Git, "Before opening a PR"), and are usually done already:

1. Build and test through the build-validator agent. No new failures.
2. The code-review agent, plus security-data-review where CLAUDE.md requires it. Fix critical
   and high findings.
3. The `local-check` skill, for any change to `web/`, `firebase.json` or `firestore.rules`.
   In review mode, ask it to leave the app running.

If any of these fails, stop in hold mode and report, whatever mode the owner picked.

## 2. Commit, push and open the PR

1. Stage files by name and commit, with `Closes #N` or `Refs #N` and the attribution line.
2. Push the branch: `git push -u origin <branch>`. Never push main.
3. Open the PR against the base branch in your brief: `main`, or `release/<name>` when the
   work is part of a bundle (the `plan-delivery` skill). The body says what changed, why, what
   could go wrong, what was tested (with the local check's table), and what was not checked.
4. Wait for the checks to finish: run `gh pr checks <n> --watch` as a background task and wait
   for it to end. "No checks reported" means not started, not passed. A failed check means
   hold: fix it on the branch if the cause is clear, push, and wait again, at most three rounds.

## 3. Safety triggers

Even in auto mode, switch to hold and tell the owner which trigger applied when the change:

- touches `firestore.rules`, `firebase.json` or anything in `.github/workflows/`;
- changes the data model or the shape of a stored document;
- edits docs/BUSINESS-RULES.md, CLAUDE.md, the agents, the skills, or any doc that needs the
  owner's approval;
- has a review finding of medium or above that is not fixed;
- has a local check that failed or could not run;
- did something the brief did not ask for.

## 4. By mode

**auto.** Merge: `gh pr merge <n> --squash --delete-branch`. The guard hook asks the owner to
confirm every merge; that click is expected. Then go to section 5.

**review.** Tell the owner the PR link, the local URL (`http://localhost:5173/`), and a short
list of what to look at. Wait. On "merge it", stop the local app (local-check step 4) and merge
as in auto. On feedback, change the code, rerun section 1 as needed, push, and report again.

**hold.** Report and wait. Then follow the owner's instruction: "merge it" as in auto, more
changes as in review, or "hold for bundle", which leaves the PR open for the coordinating session.

A PR whose base is `release/<name>` merges into the release branch: nothing deploys, so skip the
deploy steps in section 5 and tell the coordinating session it is in.

## 5. After a merge to main

1. The after-merge steps in CLAUDE.md (verify MERGED and the head, switch to main, pull
   `--ff-only`, delete the local branch if it still exists, show status).
2. Wait for the deploy: find the Deploy run for the merge commit
   (`gh run list --workflow deploy.yml --limit 3`) and run `gh run watch <id>` in the
   background until it ends. If it failed, report the failing step
   (`gh run view <id> --log-failed`) and stop.
3. Run the deployment-validator agent and report its verdict and its checklist.

## Report

At each stop: the mode, the PR link, check results, the local check's table, review findings
left open, any trigger that switched you to hold, and what happens next.
