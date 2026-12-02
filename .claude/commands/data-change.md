---
description: Procedure for any bulk or destructive data operation: analyze, dry-run with counts, wait for approval, execute, verify.
disable-model-invocation: true
argument-hint: [describe the data change]
---

Procedure for a bulk or destructive change to live data (Cosmos DB database FMAMDB and the Blob storage account today; see docs/INFRASTRUCTURE.md for the Google Cloud equivalents once they exist). Follow the steps in order. Do not skip ahead. Use PowerShell syntax.

The change to make: $ARGUMENTS

You hold no database or storage credentials. Commands that list keys, connection strings or tokens are denied, and you must not look for them. You produce the analysis, the dry-run plan and the approval step. I run or authorize the execution, and I tell you how you may reach the data. If there is no safe read-only way to get counts, say so and stop. Do not invent one.

## Step 0: how it would be undone

Find out what backup covers the data the change touches, read-only, and tell me:

- Azure Cosmos DB: `az cosmosdb show -n fmassman-db-serverless -g fmassman-rg --query backupPolicy` (nothing else from that command). When last checked (2026-11-29) the policy was Periodic: a backup every 240 minutes, kept 8 hours, restored only through an Azure support request. That is not enough on its own.
- Blob storage: deleted blobs are gone unless soft delete is on. Say whether the change deletes or overwrites blobs.
- Google Cloud, once in use: the backup and point-in-time recovery settings named in docs/INFRASTRUCTURE.md.

If the policy does not give a point-in-time restore, an export of every container or collection the change touches is required before step 4. I take the export, or tell you how to. Do not go on to step 4 until I confirm it exists.

## Step 1: analyze

Write down, in plain language:

- what the change does and why
- which containers and which partition keys it touches (ARCHITECTURAL_CONTEXT.md section 2)
- which documents or files it reads, updates or deletes, and how they are selected
- the rules that apply from docs/BUSINESS-RULES.md
- open issues about the same area (`gh issue list --state open --limit 100`). Also read each issue's comments (`gh issue view <n> --comments`), because some deviations are recorded only in comments.
- what could go wrong, and how it would be undone (step 0)

Ask me about intended behavior if BUSINESS-RULES does not answer it. Ask me before any data model change, with two or three options, your recommendation and the tradeoffs. Decide implementation details yourself.

## Step 2: dry run

Prepare a dry run that makes no writes. Code or scripts you write default to dry run and need an explicit flag to write. Every query and write passes the partition key. Report counts per container and per partition: documents that would change, would be deleted, would be skipped, and anything unexpected. Include a small sample of document ids, never secrets or tokens. If counts cannot be obtained without live credentials, say so and stop.

## Step 3: approval

Stop. Show the analysis, the counts, the backup or export that covers it, and the exact operation. Wait for my explicit yes. My approval covers those counts only. If the real counts differ at execution, stop and report.

## Step 4: execute

Begin by confirming that the backup or export from step 0 still covers the data. Record the current UTC time immediately before the first write and tell me.

Only after my yes, and only the approved operation, through the access path I name. Keep each batch within one partition. Stop at the first unexpected result. Keep a local log of changed document ids outside the repository.

## Step 5: verify

Re-run the count queries. Compare with the dry run and with what the execution reported. Spot-check a few documents. Report every difference in plain language, and state whether the change is complete. If the result is bad, say how to recover from the export or backup in step 0, and what writes made after step 4 would be lost.
