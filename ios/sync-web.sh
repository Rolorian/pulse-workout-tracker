#!/usr/bin/env bash
# Copies the Pulse web app (the folder above) into ios/Web, which xtool bundles into the app.
# Run it before every build so the iOS app has your latest changes. ./run.sh does it for you.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(dirname "$here")"
rm -rf "$here/Web"
mkdir -p "$here/Web"
cd "$root"
tar --exclude='./.git' --exclude='./.github' --exclude='./ios' --exclude='./tests' --exclude='./tools' \
    --exclude='./node_modules' --exclude='./my-music' \
    --exclude='./DEVLOG.md' --exclude='./GAME_DESIGN.md' --exclude='./STYLE_GUIDE.md' --exclude='./README.txt' \
    --exclude='./pulse-workouts*' --exclude='./pulse-full-backup*' --exclude='./pulse-progress*' --exclude='*.backup.json' \
    -cf - . | tar -xf - -C "$here/Web"
echo "Copied web app into ios/Web ($(du -sh "$here/Web" | cut -f1))"
