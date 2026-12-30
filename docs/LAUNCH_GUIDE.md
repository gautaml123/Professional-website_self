# Launch and rollback guide

This puts the site live. You do steps 1 to 7 once. Afterwards, every release is: merge, then click **Approve**.

## How a release works

1. You merge a pull request into `main`.
2. The checks run again.
3. The **Production deployment** job waits for your approval.
4. You approve. GitHub signs in to Google without a key and publishes the tested files.
5. The job reads the live page back and confirms it is the new version.

**Do the steps in this order.** The approval rule must exist before GitHub learns where the live project is.

## Step 1. Create the live Firebase project

- **Where:** https://console.firebase.google.com
- **Do:** **Create a project**, for example `lokendra-gautam`. Analytics off, free **Spark** plan. The project ID becomes your address, `https://PROJECT-ID.web.app`, and **cannot be changed**, so choose it carefully.
- **Expect:** a new project, separate from the preview one.

## Step 2. Turn on Hosting

In the new project, open **Hosting**, click **Get started** and **Next** until **Continue to console**.

**Check:** the default address shown should be `PROJECT-ID.web.app`. If it has extra characters, tell Claude.

## Step 3. Create the Approve button

- **Where:** the GitHub repository, **Settings > Environments**.
- **Do:** open `production` if it exists, otherwise **New environment** and name it exactly `production`. Then:
  1. Tick **Required reviewers**, add yourself, and leave **Prevent self-review** unticked.
  2. Untick **Allow administrators to bypass configured protection rules**, if shown.
  3. Under **Deployment branches and tags**, choose **Selected branches and tags** and add `main`.
  4. Click **Save protection rules**.
- **Why:** nothing goes live until you say so, and only from `main`.

## Step 4. Protect `main`

- **Where:** **Settings > Rules > Rulesets > New ruleset > New branch ruleset**.
- **Do:**
  1. Name it `protect-main`. Set **Enforcement status** to **Active**. Leave the bypass list empty.
  2. **Target branches > Add target > Include default branch**.
  3. Tick **Restrict deletions** and **Block force pushes**.
  4. Tick **Require a pull request before merging**, with required approvals **0** (you cannot approve your own pull request).
  5. Tick **Require status checks to pass**, then add `Static checks` and `Browser tests`.
  6. Click **Create**.
- **Why:** untested changes can no longer reach `main`.

## Step 5. Let GitHub sign in to the live project

Open https://console.cloud.google.com, select the **live** project, and open **Cloud Shell** (`>_`). Paste the first line with your live project ID, then the whole block.

```bash
PROJECT_ID="your-live-project-id"
```

```bash
REPO_ID="1504630232"
NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
SA="github-production@$PROJECT_ID.iam.gserviceaccount.com"

gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudresourcemanager.googleapis.com serviceusage.googleapis.com firebasehosting.googleapis.com \
  --project="$PROJECT_ID"

gcloud iam service-accounts create github-production --project="$PROJECT_ID" --display-name="GitHub live deployer"
for ROLE in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:$SA" --role="$ROLE" --condition=None >/dev/null
done

# Stricter than preview: only a push to main, in the approved "production" environment
gcloud iam workload-identity-pools create github --project="$PROJECT_ID" --location=global --display-name="GitHub Actions"
gcloud iam workload-identity-pools providers create-oidc professional-website \
  --project="$PROJECT_ID" --location=global --workload-identity-pool=github \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition="assertion.repository_id == '$REPO_ID' && assertion.event_name == 'push' && assertion.ref == 'refs/heads/main' && assertion.environment == 'production'"

gcloud iam service-accounts add-iam-policy-binding "$SA" --project="$PROJECT_ID" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"

echo
echo "FIREBASE_PRODUCTION_PROJECT            $PROJECT_ID"
echo "PRODUCTION_SERVICE_ACCOUNT             $SA"
echo "PRODUCTION_WORKLOAD_IDENTITY_PROVIDER  projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/professional-website"
```

## Step 6. Add three variables

**Settings > Secrets and variables > Actions > Variables**, then **New repository variable** for each of the three lines printed.

## Step 7. First release

- If the launch pull request is still open, merge it now.
- If you already merged it, open the latest run on `main` under **Actions** and click **Re-run all jobs**.

Then open the run, click **Review deployments**, tick `production` and click **Approve and deploy**.

**Expect:** a green **Production deployment** job, and the live address on the run's summary page.

## Step 8. Check the live site

Open the address on your computer and phone. Try the menu, tabs and email button, and send one test message.

## Rolling back

Use this when a release looks wrong.

1. **Find it:** Firebase console, live project, **Hosting**, **Release history**. Each release shows its time; releases made by GitHub carry the commit ID as a message.
2. **Restore:** on the last good release, open the three-dot menu and choose **Roll back**. The old version is live within a minute or so.
3. **Fix the source:** on the faulty pull request in GitHub, click **Revert** and merge that. Otherwise the next release brings the fault back.

**Practise once:** after your first release, open the run, click **Re-run all jobs** and approve. That makes a second release of the same content, so you can roll back with no risk.

## When something fails

| What you see | Meaning |
|---|---|
| Job **Skipped** | The `FIREBASE_PRODUCTION_PROJECT` variable is missing, or this run is a pull request |
| **Waiting** | Normal. It needs your approval |
| "main has moved on" | You approved an old run. Approve the newest |
| "rejected by the attribute condition" | Environment name is not exactly `production`, or the block in step 5 was changed |
| "does not serve the version" | The publish ran but the address differs or is slow. Check Release history, then tell Claude |
