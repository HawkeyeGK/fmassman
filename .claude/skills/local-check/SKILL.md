---
name: local-check
description: Checks a change in the running app before it ships - starts the Firebase emulators and the dev server, signs in through Claude in Chrome, exercises what the change touched, cleans up and reports. Use before finishing any PR that changes web/, firebase.json or firestore.rules. Not needed for docs-only changes.
---

# Local check

You check the change the way the owner would, in the app running against the Firebase
emulators, and report what you saw. The owner does not need to start anything or approve the
commands below. Use PowerShell syntax.

Everything here runs against the emulators on this machine (project `demo-fmassman`). Never
point the app, a test or the browser at production, and never sign in with a real Google
account.

## 1. Start the app

1. Check that the ports are free: 4000, 8080, 9099 (emulators) and 5173 (dev server), for
   example `Get-NetTCPConnection -State Listen -LocalPort 4000,8080,9099,5173 -ErrorAction SilentlyContinue`.
   If any is in use, something you did not start is running, often the owner's own emulators.
   Do not stop it. Tell the owner what holds the port and wait.
2. Start `npm run emulators` as a background task (`run_in_background`). Wait until its output
   says "All emulators ready". It needs the portable JDK named in `tools.local.json`; if that
   fails, report it and stop.
3. Start `npm run dev` as a second background task. Wait for the `Local: http://localhost:5173/` line.

Stopping these tasks ends the emulators without their export-on-exit, so nothing you change in
the emulator data is saved into `emulator-data/`. Test freely.

## 2. Sign in

1. Load the `anthropic-skills:chrome-browser` skill, then call `tabs_context_mcp` and open a new
   tab (`tabs_create_mcp`). Never reuse the owner's tabs.
2. Open `http://localhost:5173/` and click "Sign in with Google". The Auth emulator signs in
   with the account already in the emulator data, usually without a prompt. If it shows the
   emulator's account picker, pick the existing account. If there is none, add one with a
   made-up address such as `owner@example.com`, and say so in the report: the security rules
   allow only the owner's address, so a made-up account sees no data.
3. Confirm the header shows a save. If no save exists, create one named "Local check".

## 3. Check the change

Work out the checks from the PR's issue (its "How to check" or "Done when"), the diff,
docs/BUSINESS-RULES.md and, for how pages look and behave, docs/UI-DESIGN.md. Cover:

- each behavior the change adds or fixes;
- the obvious neighbours it could break (the page around it, the other caller of a changed
  function);
- for layout changes, the widths and states the issue names. `resize_window` does not shrink a
  maximized window, so set `document.body.style.width` with `javascript_tool` to test narrow
  widths, and measure with `getBoundingClientRect()` rather than judging by eye. Reset it after.

Prefer `find`, `read_page` and `javascript_tool` measurements over screenshots for evidence;
save a screenshot (`save_to_disk`) when a picture shows the result better than numbers.

Avoid native browser dialogs (`alert`, `confirm`, `prompt`): they freeze the extension. The
app's own dialogs are fine. If one does appear, tell the owner to dismiss it in Chrome.

If a check fails, stop checking, collect what you saw, and go to step 4. Fixing it is the
calling session's job.

## 4. Clean up

1. Close the tab you opened (`tabs_close_mcp`).
2. Stop both background tasks (`TaskStop`).
3. Check the four ports again. If one is still held by a process you started (for example the
   Firestore emulator's Java process), stop that process by its id. Never stop a process you
   did not start.

When the calling skill asks you to leave the app running for the owner (finish mode "review"),
skip step 4 and give the owner the URL instead.

## 5. Report

A table of check | how | expected | seen | pass or fail, then:

- anything you could not check, and why;
- anything you noticed outside the change, as a draft issue for the owner (CLAUDE.md, Workflow);
- whether the app is still running (review mode) or cleaned up.
