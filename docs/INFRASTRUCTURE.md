# Infrastructure

Facts about where FMAssman runs. No secrets, keys or setting values belong here, only names.
Each fact sits under the cloud it belongs to. Last checked 2026-11-29 with read-only `az`
commands. "Unverified" means it could not be checked from the repo or a read-only command.

Status: **Azure is live. Google Cloud is planned and not set up.** Which GCP services replace
which Azure ones is not decided yet.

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
- Registrar and DNS records: unverified.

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

Decisions still open (ask the owner before choosing):
- Client hosting (for example Firebase Hosting or Cloud Storage with a load balancer).
- API hosting (for example Cloud Run or Cloud Functions) and whether the Functions code moves to
  ASP.NET Core.
- Database (for example Firestore, or keeping Cosmos DB from Google Cloud) and how data moves.
  FM27 starts with no migrated data (docs/BUSINESS-RULES.md section 2), which may make this simpler.
- Sign-in to replace Static Web Apps authentication (for example Firebase Authentication or
  Identity-Aware Proxy).
- Secrets (Secret Manager) and how the deploy reaches them.
- Whether fmassman.com moves to the new host, and when.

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
