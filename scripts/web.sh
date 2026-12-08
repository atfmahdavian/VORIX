#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

cleanup() {
  if [[ -n "${API_PID:-}" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

pnpm --filter @gitmanager/web-api start &
API_PID=$!

# Wait until API is up
for _ in $(seq 1 40); do
  if curl -sf "http://127.0.0.1:1422/health" >/dev/null; then
    break
  fi
  sleep 0.25
done

pnpm --filter @gitmanager/desktop dev:web
