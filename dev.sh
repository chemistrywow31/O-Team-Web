#!/usr/bin/env bash
set -euo pipefail

# ─── O-Team Dev Launcher ───
# Starts MongoDB check, backend (Express + Socket.IO), and frontend (Vite) concurrently.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Load .env
if [ -f .env ]; then
  set -a
  source .env
  set +a
  echo "[env] Loaded .env"
else
  echo "[env] WARNING: .env not found — using defaults"
fi

# ─── Preflight Checks ───

# 1. Node.js version
NODE_VERSION=$(node -v 2>/dev/null | sed 's/v//' | cut -d. -f1)
if [ -z "$NODE_VERSION" ] || [ "$NODE_VERSION" -lt 22 ]; then
  echo "[preflight] ERROR: Node.js 22+ required (found: $(node -v 2>/dev/null || echo 'not installed'))"
  exit 1
fi
echo "[preflight] Node.js $(node -v) ✓"

# 2. MongoDB connectivity
MONGO_URI="${MONGODB_URI:-mongodb://127.0.0.1:27018/oteam}"
echo "[preflight] Testing MongoDB connection: $MONGO_URI"
if ! node -e "
  const mongoose = require('mongoose');
  mongoose.connect('${MONGO_URI}', { serverSelectionTimeoutMS: 5000 })
    .then(() => { console.log('[preflight] MongoDB connected ✓'); process.exit(0); })
    .catch(e => { console.error('[preflight] MongoDB FAILED:', e.message); process.exit(1); });
"; then
  echo "[preflight] ERROR: Cannot connect to MongoDB at $MONGO_URI"
  echo "           Make sure MongoDB is running. Hint: for a replica-set Mongo"
  echo "           in Docker, add '?directConnection=true' to the URI."
  exit 1
fi

# 3. Dependencies check
if [ ! -d node_modules ]; then
  echo "[preflight] Installing dependencies..."
  npm install
fi

# 4. Shared package build check
if [ ! -f packages/shared/dist/index.js ]; then
  echo "[preflight] Building shared package..."
  npm run build -w @o-team/shared
fi

# 5. Data directory
DATA="${DATA_ROOT:-./data}"
mkdir -p "$DATA/teams" "$DATA/runs" "$DATA/templates"
echo "[preflight] Data directory: $(cd "$DATA" && pwd) ✓"

# 6. Environment summary
echo ""
echo "┌─────────────────────────────────────┐"
echo "│         O-Team Dev Environment      │"
echo "├─────────────────────────────────────┤"
printf "│ %-17s %17s │\n" "PORT" "${PORT:-3000}"
printf "│ %-17s %17s │\n" "BIND_HOST" "${BIND_HOST:-127.0.0.1}"
printf "│ %-17s %17s │\n" "MONGODB_URI" "$(echo "$MONGO_URI" | sed 's|://.*@|://***@|')"
printf "│ %-17s %17s │\n" "DATA_ROOT" "${DATA_ROOT:-./data}"
printf "│ %-17s %17s │\n" "LOG_LEVEL" "${LOG_LEVEL:-info}"
printf "│ %-17s %17s │\n" "ANTHROPIC_API_KEY" "$([ -n "${ANTHROPIC_API_KEY:-}" ] && echo 'configured' || echo 'not set')"
printf "│ %-17s %17s │\n" "UPLOAD_MAX_MB" "${UPLOAD_MAX_MB:-100}"
printf "│ %-17s %17s │\n" "TIMEOUT_SEC" "${NODE_DEFAULT_TIMEOUT_SEC:-1800}"
echo "└─────────────────────────────────────┘"
echo ""
echo "[start] Backend  → http://${BIND_HOST:-127.0.0.1}:${PORT:-3000}"
echo "[start] Frontend → http://localhost:5174"
echo "[start] Press Ctrl+C to stop both servers"
echo ""

# ─── Launch ───
npx concurrently \
  --names "server,client" \
  --prefix-colors "cyan,magenta" \
  "npm run dev -w @o-team/server" \
  "npm run dev -w @o-team/client"
