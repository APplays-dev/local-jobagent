#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 20+ is required. Install LTS from https://nodejs.org/"
  read -r -p "Press Enter to close..." _ || true
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "[ERROR] Node.js 20+ is required (found $(node -v))."
  read -r -p "Press Enter to close..." _ || true
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies with npm ci..."
  npm ci
fi

echo ""
echo "Starting Local JobAgent..."
echo "Open http://127.0.0.1:4456 in your browser (press Ctrl+C to stop)."
echo ""
exec node scripts/cli.mjs "$@"
