# Infrastructure

Facts about where FMAssman runs. No secrets, keys or setting values belong here, only names.
Each fact sits under the cloud it belongs to. Last checked 2026-11-29 with read-only `az`
commands. "Unverified" means it could not be checked from the repo or a read-only command.

Status: **Azure is live at fmassman.com. Google Cloud is set up and main deploys to it**, at
fmassman.web.app, since 2026-12-02 (cutover step 6). The domain moves at step 8
(docs/FM27-DESIGN.md).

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

### Deploys
- The Azure site keeps serving its last deployment, which should be `988dc65` (tag
  `fm26-final`); unverified, because GitHub shows no Actions run history for the repo.
- Nothing deploys to Azure any more. The workflow "Azure Static Web Apps CI/CD"
  (.github/workflows/azure-static-webapp.yml) was deleted on 2026-12-01 (cutover step 2,
  docs/FM27-DESIGN.md). It had deployed every push to main and built a preview for each pull
  request to main.
- The repository secret AZURE_STATIC_WEB_APPS_API_TOKEN_GRAY_TREE_0EAF1F610 (name only) is no
  longer used. Removing it is the owner's call when Azure is retired.
- Build inputs of that deployment: app_location fmassman.Client, api_location fmassman.Api,
  output_location wwwroot.
- No preview environments should remain. To check: `az staticwebapp environment list --name
  fmassman-swa --resource-group fmassman-rg`, where any row other than `default` is a preview.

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

## Google Cloud (live at fmassman.web.app)

Created 2026-12-01. The web app, Hosting and the deploy identity (Workload Identity Federation)
were added at cutover step 6 (2026-12-02).

### Resources
| Resource | Name | Notes |
|---|---|---|
| Project | fmassman (number 771601982699) | No organization. Billing account "Personal Dev", so the Firebase Blaze plan; free-tier limits still apply. Firebase added in the console; Google Analytics off. |
| Firestore | (default) | Native mode, us-central1. Point-in-time recovery on, 7 days. Delete protection on. |
| Authentication | Firebase Authentication | Google provider on, set in the console. Public-facing name "FMAssman"; support email is the owner's. No allowlisted external client IDs; default Web SDK configuration. |
| Budget | fmassman monthly | $10 a month on Personal Dev, filtered to this project. Emails the billing admins at 50%, 90% and 100% of actual spend and 100% of forecast. |
| Billing kill switch | project billing-guard-7k3q9 (owner's) | Disconnects the Personal Dev billing account once $100 is billed, which covers fmassman too. What fmassman keeps running after that is unverified. |
| Web app | FMAssman | Registered in the Firebase console with the default Hosting site. Its config is public and lives in `web/src/data/firebaseConfig.ts`. |
| Hosting | default site `fmassman` (fmassman.web.app) | Deployed only by `.github/workflows/deploy.yml`. Rewrites and headers, including the Content Security Policy, are in `firebase.json`. |
| Deploy service account | github-deploy@fmassman.iam.gserviceaccount.com | Roles on the project: Firebase Hosting Admin, Firebase Rules Admin, Cloud Datastore Index Admin, Service Usage Consumer. No keys. |
| Workload identity pool | `github` (global), provider `fmassman-main` | GitHub OIDC (`https://token.actions.githubusercontent.com`). Condition: repository id 1122077757, owner id 246774976, ref `refs/heads/main`, and the workflow `.github/workflows/deploy.yml` on main (`job_workflow_ref`), so no other workflow can act as the deploy account. Tokens for that repository id may act as the deploy service account (Workload Identity User). |

APIs turned on by hand: Firestore (`firestore.googleapis.com`) and Billing Budgets
(`billingbudgets.googleapis.com`), then IAM, IAM Credentials and Security Token Service
(`iam`, `iamcredentials`, `sts`) for the deploy identity. Firebase turned on its own APIs when it
was added.

### Deploy identity setup (cutover step 6, 2026-12-02)
Claude ran the first four with the owner's approval; the owner ran the role bindings, which the
guard hook refuses (R1f). The ids are numeric so that a renamed repository, or a new one with the
old name, is not trusted.

    gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com --project fmassman
    gcloud iam service-accounts create github-deploy --project fmassman --display-name "GitHub Actions deploy"
    gcloud iam workload-identity-pools create github --project fmassman --location global --display-name "GitHub Actions"
    gcloud iam workload-identity-pools providers create-oidc fmassman-main --project fmassman --location global
      --workload-identity-pool github --issuer-uri "https://token.actions.githubusercontent.com"
      --attribute-mapping "google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.repository_id=assertion.repository_id,attribute.ref=assertion.ref,attribute.job_workflow_ref=assertion.job_workflow_ref"
      --attribute-condition "assertion.repository_id=='1122077757' && assertion.repository_owner_id=='246774976' && assertion.ref=='refs/heads/main' && assertion.job_workflow_ref=='HawkeyeGK/fmassman/.github/workflows/deploy.yml@refs/heads/main'"
    # (created without job_workflow_ref, then tightened with providers update-oidc after the security review)
    # owner, one per role: firebasehosting.admin, firebaserules.admin, datastore.indexAdmin, serviceusage.serviceUsageConsumer
    gcloud projects add-iam-policy-binding fmassman --member "serviceAccount:github-deploy@fmassman.iam.gserviceaccount.com" --role roles/<role> --condition None
    # owner
    gcloud iam service-accounts add-iam-policy-binding github-deploy@fmassman.iam.gserviceaccount.com --project fmassman
      --role roles/iam.workloadIdentityUser
      --member "principalSet://iam.googleapis.com/projects/771601982699/locations/global/workloadIdentityPools/github/attribute.repository_id/1122077757"

Whether these four roles are enough is proven by the first deploy.

### Decided (owner, 2026-11-29 and 2026-11-30)
- Cost: stay inside the GCP free tier. The owner's $10 per month of developer credits covers only
  what is needed and not free.
- Region: us-central1 for everything regional. Several free tiers (for example Cloud Storage)
  cover only us-central1, us-east1 and us-west1.
- Client hosting: Firebase Hosting (free tier includes the custom domain and SSL). The client is
  a static build; the browser reads and writes Firestore directly, so there is no API tier for
  app data.
- Database: Firestore in Native mode, the project's `(default)` database (the only one the free
  tier covers). Access is limited to the owner's account by Firestore security rules. It starts
  with no data migrated from Cosmos DB (docs/BUSINESS-RULES.md section 2).
- Sign-in: Firebase Authentication with Google sign-in.
- Server code: none. The site is a static build on Firebase Hosting and the browser talks to
  Firestore directly. No Cloud Run and no Secret Manager. Adding server code is an architecture
  decision for the owner.
- Environments: production only, with no second GCP project and no PR previews (a Firebase
  Hosting preview channel would share the production database). Tests, security-rules tests and
  local browser testing run against the Firebase Emulator Suite on the developer machine and in
  CI. Deployed configuration is first checked in production.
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
- Domain: fmassman.com moves to Firebase Hosting by a DNS change at Porkbun once the new version
  is complete. Then the Azure project is retired.
- Deploy: GitHub Actions. ci.yml runs on every pull request and push to main (typecheck, Vitest,
  build, security-rules tests in the emulator). deploy.yml runs on push to main after CI passes
  and runs `firebase deploy --only hosting,firestore:rules,firestore:indexes`. GitHub signs in to
  Google Cloud with Workload Identity Federation, trusted only for HawkeyeGK/fmassman on main,
  acting as a deploy-only service account. There are no service-account keys. deploy.yml runs
  when a CI run for a push to main passes, and deploys the commit CI tested. The roles and setup
  commands are under Resources and Deploy identity setup above.
- Smoke test (added 2026-12-04): after each deploy a second job in deploy.yml, with no Google credential, runs
  `scripts/smoke.mjs` against fmassman.web.app (GET only): app routes, a missing asset, the root
  headers, and refusal of anonymous Firestore reads. A failure marks the Deploy run failed; it
  does not roll anything back.
- Dependency updates: Dependabot, monthly, for npm (root and web) and GitHub Actions. Minor and
  patch updates are grouped into one PR per ecosystem; major versions wait for the yearly upgrade
  session. CI gates every update.
- Secrets: none. The Firebase web config is public by design, deploys use Workload Identity
  Federation, and there is no server, so there is no Secret Manager.
- Logging: no log service. The browser shows errors on screen with the Firestore error code,
  each import leaves an `imports` record, deploy logs are in the GitHub Actions run, and Firestore
  usage and rule denials are on the Firebase console's usage page.
- Cost alerts: a Cloud Billing budget of $10 a month on the project, emailing the owner at 50%,
  90% and 100% of actual spend and at 100% of forecast. A budget alerts and does not cap spending.
  The only paid items are Firestore use beyond the free tier and PITR storage.
- CI (added at cutover step 5): `.github/workflows/ci.yml` runs typecheck, build, Vitest and the
  security-rules tests on every pull request and push to main. It deploys nothing and needs no
  secrets. Dependabot (`.github/dependabot.yml`) is set up as above.
- Emulators on the developer machine: Auth, Firestore and the Emulator UI under the project id
  `demo-fmassman`, which cannot reach a real Firebase project, on ports 9099, 8080 and 4000.
  Started with `npm run emulators`; data kept in the git-ignored `emulator-data/`.
- JDK for the emulators: Eclipse Temurin 21 (portable zip, checksum verified) at
  `C:\Tools\jdk-21`, named in the git-ignored `tools.local.json`. Nothing is installed
  system-wide; CI uses `actions/setup-java`.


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
