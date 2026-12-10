#!/usr/bin/env bash
# Build Pulse and install it on your plugged-in iPhone: copies the web app, then runs xtool.
# Extra arguments go to xtool, e.g. ./run.sh build   (build only, no install)
set -euo pipefail
cd "$(dirname "$0")"
./sync-web.sh
xtool dev "$@"
