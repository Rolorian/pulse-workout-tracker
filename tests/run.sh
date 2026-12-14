#!/usr/bin/env bash
# Run every Pulse test against a local server. Usage: tests/run.sh [test-name ...]
# Needs Node and Playwright with Chromium (npm i -g playwright && npx playwright install chromium).
set -u
cd "$(dirname "$0")/.."
PORT="${PULSE_PORT:-8782}"
export PULSE_URL="http://localhost:$PORT"
# let a globally installed Playwright be found by require()
if [ -z "${NODE_PATH:-}" ] && command -v npm >/dev/null; then export NODE_PATH="$(npm root -g)"; fi
started=""
if ! curl -s -o /dev/null "$PULSE_URL/index.html"; then
  python3 -m http.server "$PORT" >/dev/null 2>&1 & started=$!
  for _ in $(seq 1 50); do curl -s -o /dev/null "$PULSE_URL/index.html" && break; sleep 0.1; done
fi
mkdir -p /tmp/shots/p1 /tmp/shots/p2
# name or name:Time/Zone (runs that suite with the browser in another time zone)
names=("$@"); [ ${#names[@]} -eq 0 ] && names=(core core:America/Los_Angeles circuit foundation offline overhaul lite lite:America/Los_Angeles)
failed=0
for n in "${names[@]}"; do
  echo "== $n"
  file="${n%%:*}"; tz=""; [ "$file" != "$n" ] && tz="${n#*:}"
  out="$(PULSE_TZ="$tz" node "tests/$file.test.js" 2>&1)"; rc=$?
  printf '%s\n' "$out" | grep -v '^PASS'
  [ "$rc" -ne 0 ] && failed=$((failed + 1))
done
echo "== balance sim"; node tests/balance.sim.js | tail -3
[ -n "$started" ] && kill "$started"
if [ "$failed" -ne 0 ]; then echo "$failed test file(s) FAILED"; exit 1; fi
echo "All test files passed."
