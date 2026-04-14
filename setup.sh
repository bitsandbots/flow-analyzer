#!/usr/bin/env bash
# ──────────────────────────────────────────────
# Flow Analyzer — Setup / Install Script
# Installs deps, builds frontend, creates systemd service.
#
# Usage: bash setup.sh [--port PORT] [--root DIR] [--no-service]
# ──────────────────────────────────────────────

set -euo pipefail

APP_NAME="flow-analyzer"
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVICE_FILE="/etc/systemd/system/${APP_NAME}.service"
PORT=8090
ROOT=$(eval echo "~${SUDO_USER:-$(whoami)}")
NO_SERVICE=false

# ── Argument parsing ──────────────────────────
while [[ $# -gt 0 ]]; do
  case $1 in
    --port)    PORT="$2"; shift 2 ;;
    --root)    ROOT="$2"; shift 2 ;;
    --no-service) NO_SERVICE=true; shift ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

USER_NAME="${SUDO_USER:-$(whoami)}"

# Colors
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'

log()  { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; exit 1; }
step() { echo -e "\n${CYAN}── $1 ──${NC}"; }

echo ""
echo "  ┌──────────────────────────────────────────┐"
echo "  │   Flow Analyzer Setup                    │"
printf "  │   Port : %-33s│\n" "$PORT"
printf "  │   Root : %-33s│\n" "$ROOT"
printf "  │   Dir  : %-33s│\n" "${APP_DIR##*/home/*/}"
echo "  └──────────────────────────────────────────┘"
echo ""

# ── 1. Prerequisites ──────────────────────────

step "Checking prerequisites"

command -v node   &>/dev/null || err "Node.js not found. Install: sudo apt install nodejs npm"
command -v npm    &>/dev/null || err "npm not found. Install: sudo apt install npm"
command -v python3 &>/dev/null || err "Python 3 not found."

log "Node.js $(node --version)"
log "npm $(npm --version)"
log "Python $(python3 --version | cut -d' ' -f2)"

# ── 2. Node dependencies ──────────────────────

step "Installing Node dependencies"
cd "$APP_DIR"
npm install --production=false 2>&1 | tail -3
log "Node modules installed"

# ── 3. Build frontend ─────────────────────────

step "Building frontend"
npm run build 2>&1 | tail -6

[[ -d "$APP_DIR/dist" ]] || err "Build failed — dist/ not created"

FILE_COUNT=$(find "$APP_DIR/dist" -type f | wc -l)
DIST_SIZE=$(du -sh "$APP_DIR/dist" | cut -f1)
log "Built ${FILE_COUNT} files (${DIST_SIZE})"

# ── 4. Python dependencies ────────────────────

step "Installing Python dependencies"
if [[ -f "requirements.txt" ]]; then
    pip3 install -r requirements.txt --break-system-packages 2>/dev/null \
      || pip3 install -r requirements.txt --user 2>/dev/null \
      || warn "Could not install Python deps — run: pip3 install -r requirements.txt"
    log "Python dependencies installed"
else
    warn "requirements.txt not found — skipping Python deps"
fi

# ── 5. Systemd service ────────────────────────

step "Creating systemd service"

if $NO_SERVICE; then
    warn "Skipping service install (--no-service)"
elif [[ "$(id -u)" -ne 0 ]]; then
    warn "Not root — printing service file for manual install:"
    echo ""
    cat << EOF
  sudo tee ${SERVICE_FILE} > /dev/null << 'SVCEOF'
  [Unit]
  Description=Flow Analyzer — 3-Tier Application Flow Visualizer
  After=network.target

  [Service]
  Type=simple
  User=${USER_NAME}
  WorkingDirectory=${APP_DIR}
  ExecStart=$(which python3) ${APP_DIR}/server.py --port ${PORT} --root ${ROOT}
  Restart=on-failure
  RestartSec=5
  Environment=PYTHONUNBUFFERED=1

  [Install]
  WantedBy=multi-user.target
  SVCEOF
  sudo systemctl daemon-reload
  sudo systemctl enable --now ${APP_NAME}
EOF
    echo ""
else
    cat > "$SERVICE_FILE" << EOF
[Unit]
Description=Flow Analyzer — 3-Tier Application Flow Visualizer
After=network.target

[Service]
Type=simple
User=${USER_NAME}
WorkingDirectory=${APP_DIR}
ExecStart=$(which python3) ${APP_DIR}/server.py --port ${PORT} --root ${ROOT}
Restart=on-failure
RestartSec=5
Environment=PYTHONUNBUFFERED=1

[Install]
WantedBy=multi-user.target
EOF
    systemctl daemon-reload
    systemctl enable "$APP_NAME"
    systemctl restart "$APP_NAME"
    log "Service installed and started: ${APP_NAME}"
fi

# ── 6. Verify ─────────────────────────────────

step "Verification"

python3 -c "from flask import Flask; print('Flask OK')" 2>/dev/null && log "Flask import OK"
[[ -f "$APP_DIR/dist/index.html" ]] && log "dist/index.html present"

IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")

echo ""
echo "  ┌──────────────────────────────────────────────┐"
echo "  │  Setup complete!                             │"
echo "  │                                              │"
printf "  │  Access:   http://%-28s│\n" "${IP}:${PORT}"
echo "  │                                              │"
echo "  │  Service commands:                           │"
printf "  │    sudo systemctl start   %-18s│\n" "$APP_NAME"
printf "  │    sudo systemctl stop    %-18s│\n" "$APP_NAME"
printf "  │    sudo systemctl status  %-18s│\n" "$APP_NAME"
printf "  │    journalctl -u %-27s│\n" "$APP_NAME -f"
echo "  │                                              │"
echo "  │  Dev mode:   npm run dev                     │"
echo "  │  Manual:     python3 server.py --root ~/     │"
echo "  └──────────────────────────────────────────────┘"
echo ""
