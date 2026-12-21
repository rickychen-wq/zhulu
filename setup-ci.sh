#!/bin/bash
# 一次性設定：讓 GitHub 推上去就自動部署後端（不用金鑰，用 GitHub 的身分驗證）
# 在 Cloud Shell 執行：bash ~/zhulu/setup-ci.sh
set -e
P=zhulu-5768a
REPO=rickychen-wq/zhulu
SA=zhulu-deploy@$P.iam.gserviceaccount.com
NUM=$(gcloud projects describe $P --format='value(projectNumber)')
gcloud config set project $P -q >/dev/null
echo "== 啟用需要的服務"
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com -q
echo "== 建立部署用的服務帳戶"
gcloud iam service-accounts describe $SA >/dev/null 2>&1 || gcloud iam service-accounts create zhulu-deploy --display-name="逐鹿自動部署" -q
for R in roles/firebase.admin roles/cloudfunctions.admin roles/run.admin roles/iam.serviceAccountUser roles/cloudscheduler.admin roles/artifactregistry.admin roles/cloudbuild.builds.editor roles/serviceusage.serviceUsageConsumer roles/firebaserules.admin roles/datastore.indexAdmin; do
  gcloud projects add-iam-policy-binding $P --member="serviceAccount:$SA" --role=$R --condition=None -q >/dev/null && echo "  $R"
done
echo "== 讓 GitHub（只限 $REPO 這個 repo）可以用這個帳戶"
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || gcloud iam workload-identity-pools create github --location=global --display-name="GitHub" -q
gcloud iam workload-identity-pools providers describe github --location=global --workload-identity-pool=github >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github --display-name="GitHub" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
    --attribute-condition="assertion.repository=='$REPO'" -q
gcloud iam service-accounts add-iam-policy-binding $SA --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUM/locations/global/workloadIdentityPools/github/attribute.repository/$REPO" -q >/dev/null
echo
echo "完成！PROVIDER=projects/$NUM/locations/global/workloadIdentityPools/github/providers/github"
