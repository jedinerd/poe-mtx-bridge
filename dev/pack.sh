#!/bin/sh
# Zips the files Chrome needs, from the current commit, into dist/.
set -e
cd "$(dirname "$0")/.."
v=$(node -p "JSON.parse(require('fs').readFileSync('manifest.json','utf8')).version")
mkdir -p dist
git archive --format=zip --prefix=poe-mtx-bridge/ -o "dist/poe-mtx-bridge-$v.zip" HEAD \
  manifest.json background.js core.js shop.js shop.css browse.html browse.css browse.js data/compat.json icons README.md LICENSE docs
echo "dist/poe-mtx-bridge-$v.zip"
