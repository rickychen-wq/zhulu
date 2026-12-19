#!/bin/bash
# 檢查《逐鹿》後端是否能從外面呼叫（沒登入應該回「請先登入」）
for f in build sync register; do
  echo "== $f"; curl -s -X POST -H 'Content-Type: application/json' -d '{"data":{}}' https://asia-east1-zhulu-5768a.cloudfunctions.net/$f; echo
done
