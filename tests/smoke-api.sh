#!/usr/bin/env bash
set -euo pipefail

base_url="${1:-http://127.0.0.1:8081}"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

curl --fail --silent --show-error "$base_url/backend/health.php" > "$tmp_dir/health.json"
php -r '$data = json_decode(file_get_contents($argv[1]), true); exit(($data["success"] ?? false) ? 0 : 1);' "$tmp_dir/health.json"

curl --fail --silent --show-error "$base_url/backend/get-specialists.php" > "$tmp_dir/specialists.json"
php -r '$data = json_decode(file_get_contents($argv[1]), true); exit(($data["success"] ?? false) && count($data["specialists"] ?? []) >= 3 ? 0 : 1);' "$tmp_dir/specialists.json"

status="$(curl --silent --output "$tmp_dir/unauthorized.json" --write-out '%{http_code}' "$base_url/backend/get-notes.php?user_id=1101")"
test "$status" = "401"

curl --fail --silent --show-error \
  --cookie-jar "$tmp_dir/cookies.txt" \
  --header 'Content-Type: application/json' \
  --data '{"email":"client@luchik.demo","password":"DemoPass123!"}' \
  "$base_url/backend/login.php" > "$tmp_dir/login.json"
php -r '$data = json_decode(file_get_contents($argv[1]), true); exit(($data["success"] ?? false) && ($data["user"]["role"] ?? "") === "client" ? 0 : 1);' "$tmp_dir/login.json"

curl --fail --silent --show-error \
  --cookie "$tmp_dir/cookies.txt" \
  "$base_url/backend/get-notes.php?user_id=1101" > "$tmp_dir/notes.json"
php -r '$data = json_decode(file_get_contents($argv[1]), true); exit(($data["success"] ?? false) && count($data["notes"] ?? []) >= 2 ? 0 : 1);' "$tmp_dir/notes.json"

echo "API smoke tests passed."
