#!/bin/bash
# 在 Google Cloud Shell 部署《逐鹿》後端：bash ~/zhulu/deploy.sh
set -e
cd ~/zhulu && git pull -q
cd functions && npm ci --silent && cd ..
npx -y firebase-tools@latest deploy --only firestore,functions --project zhulu-5768a --non-interactive --force 2>&1 | tail -60
