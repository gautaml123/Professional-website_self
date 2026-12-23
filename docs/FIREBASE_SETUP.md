# Firebase preview setup

A **preview** is a temporary copy of the site at its own link, so you can inspect a change before it goes live. These steps are done once, take about 20 minutes, and are done by you. No password or key is ever copied into GitHub or a chat.

This guide sets up the **preview project only**. The live project comes in the next checkpoint.

## How it works

1. You open a pull request. The two check jobs run.
2. If both pass, the preview job asks GitHub for a short-lived identity token (**OIDC**). It says which repository and event the run belongs to.
3. Google checks the token against rules you set below (**Workload Identity Federation**). If it matches, Google lends the job a **service account**, a robot user, for a few minutes.
4. The job uploads the tested site to a **preview channel**. The link appears on the pull request and expires after 7 days.

Until step 4 of this guide is done, the preview job shows as "Skipped". That is expected.

## Step 1. Create the preview project

- **Where:** https://console.firebase.google.com
- **Do:** click **Create a project** (or **Add project**). Name it something like `lg-site-preview`. Turn Google Analytics **off**. Stay on the free **Spark** plan.
- **Why:** previews get their own project, so the preview robot has no way to touch the live site.
- **Expect:** a new project. Open **Project settings** (gear icon) and note the **Project ID** and **Project number**.

## Step 2. Turn on Hosting

- **Where:** in that project, the left menu, **Hosting** (under "Hosting & Serverless" or "Build").
- **Do:** click **Get started**, then **Next** through the screens to **Continue to console**. You can ignore the commands it shows.
- **Why:** this creates the website slot that previews are uploaded to.
- **Expect:** a Hosting page showing a default address ending in `.web.app`.

## Step 3. Let GitHub sign in without a key

- **Where:** https://console.cloud.google.com, with the preview project selected at the top. Click the **Activate Cloud Shell** icon `>_` at the top right. This is a terminal in your browser with the Google tools already installed.
- **Do:** paste the first line with your own project ID, press Enter, then paste the whole block.

```bash
PROJECT_ID="your-preview-project-id"
```

```bash
REPO_ID="1504630232"   # this GitHub repository's permanent number
NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
SA="github-preview@$PROJECT_ID.iam.gserviceaccount.com"

# Switch on the Google services this needs
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudresourcemanager.googleapis.com serviceusage.googleapis.com firebasehosting.googleapis.com \
  --project="$PROJECT_ID"

# The robot user, with permission for Hosting only
gcloud iam service-accounts create github-preview --project="$PROJECT_ID" --display-name="GitHub preview deployer"
for ROLE in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:$SA" --role="$ROLE" --condition=None >/dev/null
done

# Trust GitHub, but only pull request runs of this repository
gcloud iam workload-identity-pools create github --project="$PROJECT_ID" --location=global --display-name="GitHub Actions"
gcloud iam workload-identity-pools providers create-oidc professional-website \
  --project="$PROJECT_ID" --location=global --workload-identity-pool=github \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition="assertion.repository_id == '$REPO_ID' && assertion.event_name == 'pull_request'"

# Let those runs act as the robot user
gcloud iam service-accounts add-iam-policy-binding "$SA" --project="$PROJECT_ID" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"

echo
echo "FIREBASE_PREVIEW_PROJECT            $PROJECT_ID"
echo "PREVIEW_SERVICE_ACCOUNT             $SA"
echo "PREVIEW_WORKLOAD_IDENTITY_PROVIDER  projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/professional-website"
```

- **Expect:** three lines at the end, each a name and a value. None of them is a password.
- **If it fails:** copy the red error message (it contains no secrets) and send it to Claude. "Already exists" messages after running the block twice are harmless.

## Step 4. Tell GitHub where to deploy

- **Where:** the repository, **Settings > Secrets and variables > Actions**, the **Variables** tab (not Secrets).
- **Do:** click **New repository variable** three times, once for each line printed above: name on the left, value on the right.
- **Why:** the workflow reads these to know which project and robot user to use. They are addresses, not passwords.
- **Expect:** three variables in the list.

## Step 5. Run your first preview

- **Do:** open the pull request. If its checks already finished, open the latest run and click **Re-run all jobs**.
- **Expect:** three green jobs. The pull request shows **View deployment**, and the run's summary page shows the preview link.

## Step 6. Check the preview

Open the link on your computer and phone. Check the menu, tabs, photo and email button, then send one real message through the contact form and confirm it reaches your inbox.

The link is hard to guess but **not password protected**.

## Optional: the Firebase tool on your own computer

Not needed for previews. To try the hosting settings locally, install Node.js 24, then from the repository folder:

```bash
cd deploy && npm ci --ignore-scripts && cd ..
deploy/node_modules/.bin/firebase login      # opens your browser
deploy/node_modules/.bin/firebase emulators:start --only hosting --project your-preview-project-id
```

Open http://127.0.0.1:5000. `firebase init` is not needed: `firebase.json` is already written.

## When the preview job fails

| Message | Likely cause |
|---|---|
| Job is "Skipped" | `FIREBASE_PREVIEW_PROJECT` is missing, or the pull request is from a fork or Dependabot |
| `unauthorized_client` or "rejected by the attribute condition" | A typo in the repository number or provider name |
| `Permission 'iam.serviceAccounts.getAccessToken' denied` | The last command of step 3 did not run, or has not taken effect yet. Wait five minutes and re-run |
| `HTTP Error: 403` while deploying | A role is missing on the robot user |

## Undoing it

Delete the three variables and the preview job is skipped again. Deleting the Google Cloud project removes everything else.
