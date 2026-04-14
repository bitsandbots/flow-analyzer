#!/usr/bin/env bash
# Build and package a distributable release tarball.
# Output: releases/flow-analyzer-<version>.tar.gz
# Contents: dist/, server.py, setup.sh, scripts/, package.json, README.md

set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

VERSION=$(node -p "require('./package.json').version")
NAME="flow-analyzer-${VERSION}"
RELEASES_DIR="$APP_DIR/releases"
OUT="$RELEASES_DIR/${NAME}.tar.gz"

GREEN='\033[0;32m'; CYAN='\033[0;36m'; NC='\033[0m'
log()  { echo -e "${GREEN}[✓]${NC} $1"; }
step() { echo -e "\n${CYAN}── $1 ──${NC}"; }

step "Building frontend (v${VERSION})"
npm run build 2>&1 | tail -4

step "Packaging release"
mkdir -p "$RELEASES_DIR"

tar -czf "$OUT" \
  --transform "s|^\.|${NAME}|" \
  --exclude='./.git' \
  --exclude='./node_modules' \
  --exclude='./releases' \
  --exclude='./src' \
  --exclude='./vite.config.js' \
  --exclude='./package-lock.json' \
  --exclude='./.gitignore' \
  --exclude='./index.html' \
  --exclude='./*.txt' \
  .

TARSIZE=$(du -sh "$OUT" | cut -f1)
log "Created: releases/${NAME}.tar.gz (${TARSIZE})"

echo ""
echo "  Contents:"
tar -tzf "$OUT" | sed 's/^/    /'
echo ""
echo "  Install on target:"
echo "    tar -xzf ${NAME}.tar.gz"
echo "    cd ${NAME} && sudo bash setup.sh"
echo ""
