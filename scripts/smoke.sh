#!/bin/sh
# ตรวจว่าระบบที่รันด้วย docker compose ใช้งานได้จริงตั้งแต่หน้าเว็บถึงฐานข้อมูล
set -eu
base=${BASE_URL:-http://127.0.0.1:3000}
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT

curl -fsS "$base/api/health" | grep -q '"ok"'
curl -fsS "$base/login" >/dev/null
curl -fsS -L "$base/api/docs" | grep -qi swagger
curl -fsS -c "$jar" -H 'content-type: application/json' -H 'origin: http://localhost:3000' \
  -d "{\"email\":\"member@slotify.test\",\"password\":\"${SEED_PASSWORD:-slotify-dev-password}\"}" \
  "$base/api/auth/login" >/dev/null
curl -fsS -b "$jar" "$base/resources" | grep -q '3D printer'
echo 'smoke test passed'
