#!/usr/bin/env bash
# Bump the patch or minor version in package.json.
# Usage: bash scripts/bump-version.sh [patch|minor]

set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

PART="${1:-patch}"

node -e "
const fs = require('fs');
const p = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const [ma, mi, pa] = p.version.split('.').map(Number);
if ('$PART' === 'minor') {
  p.version = ma + '.' + (mi + 1) + '.0';
} else {
  p.version = ma + '.' + mi + '.' + (pa + 1);
}
fs.writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n');
console.log('Version bumped to ' + p.version);
"
