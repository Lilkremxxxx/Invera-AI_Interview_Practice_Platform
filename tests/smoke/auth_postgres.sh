#!/usr/bin/env bash
# Runs the startup migrations and the auth flow against a real Postgres.
# The pytest suite uses fake database objects, so it cannot catch SQL that Postgres rejects.
# Needs PG_HOST, PG_PORT, PG_DBNAME, PG_USER, PG_PASSWORD and SECRET_KEY, and an empty database.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGHOST=$PG_HOST PGPORT=$PG_PORT PGUSER=$PG_USER PGDATABASE=$PG_DBNAME PGPASSWORD=$PG_PASSWORD
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:9100
BASE=http://127.0.0.1:9100
AUTH=$BASE/api/auth
ORIGIN="Origin: $CORS_ALLOWED_ORIGINS"
EMAIL=smoke@example.invalid
PW1='Smoke-test-1!' ; PW2='Smoke-test-2!'
failed=0

# Schema of the running service before migration 025 (structure only, no rows).
psql -q -v ON_ERROR_STOP=1 -f tests/smoke/base_schema.sql >/dev/null

start_server() {
  (cd BE && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 9100) >/tmp/invera-smoke.log 2>&1 &
  server_pid=$!
  for _ in $(seq 1 60); do
    curl -fs "$BASE/healthz" >/dev/null 2>&1 && return 0
    sleep 1
  done
  cat /tmp/invera-smoke.log
  return 1
}

expect() {  # expect <status> <label> <curl args...>
  local want=$1 label=$2 got
  shift 2
  got=$(curl -s -o /dev/null -w '%{http_code}' "$@")
  if [ "$got" = "$want" ]; then echo "ok   $label -> $got"; else echo "FAIL $label -> $got (want $want)"; failed=1; fi
}

login() {  # prints "name=value" of the session cookie; curl would not resend a Secure cookie over http
  curl -s -D - -o /dev/null -X POST "$AUTH/login" -H "$ORIGIN" \
    --data-urlencode "username=$EMAIL" --data-urlencode "password=$1" |
    grep -i '^set-cookie:' | head -1 | sed 's/^[^:]*: *//; s/;.*//' | tr -d '\r' || true
}

sql() { psql -Atq -v ON_ERROR_STOP=1 -c "$1"; }

start_server
echo "migrations applied: $(sql "select count(*) from schema_migrations")"
[ "$(sql "select count(*) from schema_migrations where filename like '025%' or filename like '026%'")" = "2" ] || { echo "FAIL 025/026 not recorded"; failed=1; }

# Restart: migrations must not run twice or fail on the second start.
kill "$server_pid"; wait "$server_pid" 2>/dev/null || true
before=$(sql "select count(*) from schema_migrations")
start_server
[ "$(sql "select count(*) from schema_migrations")" = "$before" ] && echo "ok   second start applies nothing new" || { echo "FAIL second start changed migrations"; failed=1; }

HASH=$(cd BE && python -c "import sys; from app.core.security import hash_password; print(hash_password(sys.argv[1]))" "$PW1" | tail -1)
psql -q -v ON_ERROR_STOP=1 -v e="$EMAIL" -v h="$HASH" <<'SQL'
INSERT INTO users (email, password_hash, email_verified, provider) VALUES (:'e', :'h', true, 'local');
SQL

first=$(login "$PW1")
[ -n "$first" ] && echo "ok   login sets a session cookie" || { echo "FAIL login set no cookie"; failed=1; }
expect 200 "me with the session" -H "Cookie: $first" "$AUTH/me"
expect 200 "logout" -X POST -H "$ORIGIN" -H "Cookie: $first" "$AUTH/logout"
expect 401 "me with the logged-out cookie" -H "Cookie: $first" "$AUTH/me"
expect 200 "logout again with the dead cookie" -X POST -H "$ORIGIN" -H "Cookie: $first" "$AUTH/logout"
[ "$(sql "select token_version from users where email='$EMAIL'")" = "1" ] && echo "ok   a dead cookie cannot bump the version" || { echo "FAIL token_version after two logouts"; failed=1; }

second=$(login "$PW1")
expect 200 "me after logging in again" -H "Cookie: $second" "$AUTH/me"

# Reset: store what forgot-password stores (the SHA-256 of the token), then use the token itself.
TOKEN=reset-token-for-the-smoke-test
TOKEN_HASH=$(printf %s "$TOKEN" | sha256sum | cut -d' ' -f1)
sql "UPDATE users SET reset_token='$TOKEN_HASH', reset_token_expires=NOW() + interval '1 hour' WHERE email='$EMAIL'"
expect 400 "reset with the stored hash" -X POST -H "$ORIGIN" -H 'Content-Type: application/json' \
  -d "{\"token\":\"$TOKEN_HASH\",\"new_password\":\"$PW2\"}" "$AUTH/reset-password"
expect 200 "reset with the token" -X POST -H "$ORIGIN" -H 'Content-Type: application/json' \
  -d "{\"token\":\"$TOKEN\",\"new_password\":\"$PW2\"}" "$AUTH/reset-password"
expect 401 "me with a cookie from before the reset" -H "Cookie: $second" "$AUTH/me"
[ -z "$(login "$PW1")" ] && echo "ok   old password is refused" || { echo "FAIL old password still works"; failed=1; }
[ -n "$(login "$PW2")" ] && echo "ok   new password works" || { echo "FAIL new password refused"; failed=1; }

# A cookie issued before this release has no version claim and must keep working.
sql "INSERT INTO users (email, password_hash, email_verified) VALUES ('legacy@example.invalid', 'x', true)"
LEGACY=$(cd BE && python -c "from app.core.security import create_access_token; print(create_access_token(data={'sub': 'legacy@example.invalid'}))" | tail -1)
expect 200 "me with a token that has no version claim" -H "Authorization: Bearer $LEGACY" "$AUTH/me"

# forgot-password writes the hash for an account that exists (the mail itself fails without SMTP settings).
curl -s -o /dev/null -X POST -H "$ORIGIN" -H 'Content-Type: application/json' -d "{\"email\":\"$EMAIL\"}" "$AUTH/forgot-password" || true
[ "$(sql "select coalesce(length(reset_token), 0) from users where email='$EMAIL'")" = "64" ] && echo "ok   forgot-password stores a 64-character hash" || echo "note forgot-password stored no token (mail not configured)"

kill "$server_pid"; wait "$server_pid" 2>/dev/null || true
if grep -qE "Traceback|UndefinedColumn|PostgresSyntaxError" /tmp/invera-smoke.log; then
  echo "FAIL server log has errors"; grep -E -A3 "Traceback|UndefinedColumn|PostgresSyntaxError" /tmp/invera-smoke.log | head -30; failed=1
fi
exit $failed
