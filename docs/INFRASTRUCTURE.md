# Infrastructure

Facts about where FMAssman runs. No secrets, keys or setting values belong here, only names.
Each fact sits under the cloud it belongs to. Last checked 2026-11-29 with read-only `az`
commands. "Unverified" means it could not be checked from the repo or a read-only command.

Status: **Azure is live. Google Cloud is planned and not set up.** The main GCP services are
decided; see the Google Cloud section for what is still open.

## Azure (live)

### Resources
| Resource | Name | Notes |
|---|---|---|
| Resource group | fmassman-rg | Central US |
| Static Web App | fmassman-swa | Central US, Free tier; hosts the Blazor client and the Functions API. Default host: gray-tree-0eaf1f610.4.azurestaticapps.net |
| Cosmos DB account | fmassman-db-serverless | Central US, NoSQL API, serverless; database FMAMDB. Containers and partition keys: ARCHITECTURAL_CONTEXT.md section 2 |
| Storage account | fmassmanstorage | Central US; blob containers `raw-uploads` (screenshots) and `azure-webjobs-hosts` |
| Application Insights | none found in fmassman-rg | The Api registers the SDK; where telemetry goes is unverified (issue #79) |

### Custom domains
- fmassman.com and www.fmassman.com are custom domains on the Static Web App, both Ready.
- Registrar and DNS: Porkbun (owner, 2026-11-29). DNS records: unverified.

### Deploys and PR previews
- Source: GitHub HawkeyeGK/fmassman. One branch, `main`, is production. There is no staging site.
- Workflow "Azure Static Web Apps CI/CD" (.github/workflows/azure-static-webapp.yml) deploys on
  every push to main, and builds a preview for each pull request to main; closing the PR removes
  the preview. It has no test step. Secret: AZURE_STATIC_WEB_APPS_API_TOKEN_GRAY_TREE_0EAF1F610
  (name only).
- Build inputs: app_location fmassman.Client, api_location fmassman.Api, output_location wwwroot.
- Previews: treat them as using the production database and storage (app settings are shared;
  unverified for this app). The Free tier allows 3 preview environments. Close PRs promptly.
- Preview addresses appear in `az staticwebapp environment list --name fmassman-swa
  --resource-group fmassman-rg`, where rows other than `default` are previews.

### Sign-in
- Static Web Apps built-in authentication with the Entra ID (AAD) provider (`/login` rewrites to
  `/.auth/login/aad`). The owner has the `admin` role; how the role is assigned (invitation or
  role management in the portal) is unverified.

### App settings (names only)
Read by the code:
| Name | Used for |
|---|---|
| CosmosDb | Cosmos connection string |
| BlobStorage | Storage connection string |
| CosmosSettings:* | Optional overrides for database and container names (defaults in `CosmosSettings`) |
| OpenAiKey | OpenAI API key for screenshot reading |
| MiroClientId, MiroClientSecret, MiroRedirectUrl | Miro OAuth |
| MiroBoardId | The Miro board players are pushed to |

Which of these are set in Azure is unverified. Locally they come from
fmassman.Api/local.settings.json, which is git-ignored.

### Backups
- Cosmos backup policy: Periodic, every 240 minutes, kept 8 hours (read 2026-11-29). A restore
  needs an Azure support request and only reaches back 8 hours. There is no point-in-time
  restore. For a bulk or destructive change, take an export first (/data-change).
- Blob soft delete: unverified.

## Google Cloud (planned)

Nothing exists yet. Fill this in as resources are created, with the same headings as the Azure
section: project id and region, hosting for the client, hosting for the API, database, file
storage, secrets, sign-in, deploy workflow, backups and point-in-time recovery, logging.

### Decided (owner, 2026-11-29)
- Cost: stay inside the GCP free tier. The owner's $10 per month of developer credits covers only
  what is needed and not free.
- Region: us-central1 for everything regional. Several free tiers (for example Cloud Storage)
  cover only us-central1, us-east1 and us-west1.
- Client hosting: Firebase Hosting (free tier includes the custom domain and SSL). The client is
  a static build; the browser reads and writes Firestore directly, so there is no API tier for
  app data.
- Database: Firestore in Native mode, the project's `(default)` database (the only one the free
  tier covers). Access is limited to the owner's account by Firestore security rules. FM27 starts
  with no migrated data (docs/BUSINESS-RULES.md section 2).
- Sign-in: Firebase Authentication with Google sign-in.
- Server code: Cloud Run, only for work that cannot run in the browser (Miro, which needs a client
  secret). Maximum instances: 1.
- Environments: production only, with no second GCP project. Tests, security-rules tests and
  local browser testing run against the Firebase Emulator Suite on the developer machine and in
  CI. Deployed configuration and Miro are first checked in production. Firebase Hosting preview
  channels, if used, would share the production database, so they are not used to test writes.
- Local emulators run directly on the developer machine, not in a container: a portable JDK in a
  folder the project points at, and the Firebase CLI as a project dependency rather than a global
  install. Emulator downloads are cached in the user profile.
- Backups: Firestore point-in-time recovery (PITR), which keeps 7 days of history to the minute.
  It has no free tier and costs cents a month at this data size, paid from the credits. A
  restore goes into a new database and is copied back under /data-change. Raw CSV exports are
  not kept for rebuilding data. Before a bulk or destructive change, take a Firestore export to
  Cloud Storage as well.
- Branching: no long-running branch. The last .NET version on main is tagged, and main is then
  reconfigured to deploy to GCP. The Azure site keeps serving its last deployment as a reference
  until it is retired; the tag is the way back if Azure is ever needed again.
- Domain: fmassman.com moves to Firebase Hosting by a DNS change at Porkbun once the FM27 version
  is complete. Then the Azure project is retired.

### Still open (ask the owner before choosing)
- Project id.
- Deploy workflow (for example GitHub Actions with Workload Identity Federation) and PR previews
  (for example Firebase Hosting preview channels).
- Secrets (for example Secret Manager for the Miro client secret) and how Cloud Run reaches them.
- The Miro service design (docs/BUSINESS-RULES.md section 7).
- Logging and cost alerts.

## Reading the logs

Not set up. Issue #79 ("Get Logs Working") tracks it. When logs work, record here how to query
them read-only, for each cloud.

## Verification commands (read-only)

```powershell
az staticwebapp show -n fmassman-swa -g fmassman-rg --query "{host:defaultHostname,sku:sku.name}"
az staticwebapp hostname list -n fmassman-swa -g fmassman-rg -o table
az staticwebapp environment list -n fmassman-swa -g fmassman-rg -o table
az cosmosdb show -n fmassman-db-serverless -g fmassman-rg --query backupPolicy
az cosmosdb sql container list -a fmassman-db-serverless -g fmassman-rg -d FMAMDB --query "[].name"
```
