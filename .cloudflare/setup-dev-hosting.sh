#!/usr/bin/env bash
# Run once as an authorized administrator of the TEST project from Cloud Shell.
set -euo pipefail
P=vslove-test
POOL=vslove-gh-dev
PROVIDER=github-dev
SA=github-hosting-dev
EMAIL="$SA@$P.iam.gserviceaccount.com"
REPO_ID=1403143007
OWNER_ID=337335259
CONDITION="assertion.repository_id == '$REPO_ID' && assertion.repository_owner_id == '$OWNER_ID' && assertion.ref == 'refs/heads/dev' && assertion.workflow_ref == 'ilia-dombrovski/vslove-app/.github/workflows/deploy-test-hosting.yml@refs/heads/dev'"
MAPPING='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id'
NUMBER="$(gcloud projects describe "$P" --format='value(projectNumber)')"
[[ "$NUMBER" =~ ^[0-9]+$ ]]
echo "Configuring only project $P ($NUMBER)"
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com --project="$P" --quiet
if ! gcloud iam service-accounts describe "$EMAIL" --project="$P" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$SA" --display-name='GitHub dev Hosting deployer' --project="$P" --quiet
fi
if ! gcloud iam workload-identity-pools describe "$POOL" --location=global --project="$P" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$POOL" --location=global --display-name='V Slove GitHub dev' --project="$P" --quiet
fi
if ! gcloud iam workload-identity-pools providers describe "$PROVIDER" --workload-identity-pool="$POOL" --location=global --project="$P" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --workload-identity-pool="$POOL" --location=global --issuer-uri='https://token.actions.githubusercontent.com' --attribute-mapping="$MAPPING" --attribute-condition="$CONDITION" --project="$P" --quiet
fi
# Do not silently reuse a provider with different or more permissive settings.
gcloud iam workload-identity-pools providers describe "$PROVIDER" --workload-identity-pool="$POOL" --location=global --project="$P" --format=json | python3 -c 'import json,sys; p=json.load(sys.stdin); assert p.get("attributeCondition")==sys.argv[1] and p.get("oidc",{}).get("issuerUri")=="https://token.actions.githubusercontent.com" and p.get("attributeMapping")=={"google.subject":"assertion.sub","attribute.repository_id":"assertion.repository_id"} and not p.get("disabled"), "Unexpected existing provider settings"' "$CONDITION"
for ROLE in roles/firebasehosting.admin roles/serviceusage.apiKeysViewer roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$P" --member="serviceAccount:$EMAIL" --role="$ROLE" --condition=None --quiet
done
gcloud iam service-accounts add-iam-policy-binding "$EMAIL" --role=roles/iam.workloadIdentityUser --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repository_id/$REPO_ID" --project="$P" --condition=None --quiet
echo 'AUTO DEPLOY READY'
echo 'Open GitHub Actions and rerun Deploy test site (dev) if its initial run failed.'
