#!/bin/sh
# Runs the whole test: for each Nginx config, a fresh copy of the app, then the same replay.
# Needs: nginx on the PATH, Node 22 or newer, and `pnpm build` done first.
cd "$(dirname "$0")/.."
SECS="${1:-20}"
ulimit -n 8192
mkdir -p lab/run lab/results
for NAME in baseline layered; do
  PORT=8081; [ "$NAME" = layered ] && PORT=8082
  # A fresh app and a fresh Nginx folder for every run, so nothing carries over: no queue, no cache.
  LAB=1 pnpm exec next start -p 3900 >"lab/run/app-$NAME.log" 2>&1 &
  i=0; until curl -sf -o /dev/null http://127.0.0.1:3900/api/lab/stats; do i=$((i+1)); [ $i -gt 40 ] && { echo "app did not start"; exit 1; }; sleep 0.5; done
  RUN="$PWD/lab/run/$NAME-$(date +%s)/"; mkdir -p "$RUN"
  nginx -p "$RUN" -c "$PWD/lab/nginx/$NAME.conf" || { echo "nginx did not start"; exit 1; }
  sleep 1
  node lab/replay.mjs "$NAME" "$PORT" "$SECS" >"lab/run/replay-$NAME.log" 2>&1 || echo "replay $NAME failed: see lab/run/replay-$NAME.log"
  if [ "$NAME" = layered ]; then sleep 6; node lab/fixtures.mjs "$PORT"; fi
  nginx -p "$RUN" -c "$PWD/lab/nginx/$NAME.conf" -s stop
  pkill -f "next start -p 3900" 2>/dev/null
  # The baseline run leaves thousands of closed connections that the system holds for 30 seconds.
  # Wait them out, so the next run starts on a quiet machine and is not charged for this one.
  [ "$NAME" = baseline ] && sleep 45
done
echo "done: lab/results/baseline.json, lab/results/layered.json, lab/results/fixtures.json"
