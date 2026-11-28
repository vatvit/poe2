#!/usr/bin/env bash
# Run the test gate in Docker: unit tests, then E2E (Playwright).
# Usage: scripts/test.sh [unit|e2e|all]   (default: all)
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

what="${1:-all}"
case "$what" in unit|e2e|all) ;; *) echo "unknown target: $what (unit|e2e|all)" >&2; exit 2 ;; esac

if [ ! -d "$PROJECT_ROOT/node_modules/@playwright/test" ]; then
  echo "== installing test dependencies (in container)"
  if [ -f "$PROJECT_ROOT/package-lock.json" ]; then in_docker -- npm ci --no-audit --no-fund
  else in_docker -- npm install --no-audit --no-fund; fi
fi

if [ "$what" != e2e ]; then
  echo "== unit"
  in_docker -- node --test 'tests/unit/**/*.test.mjs'
fi
if [ "$what" != unit ]; then
  echo "== e2e"
  in_docker --ipc=host -- npx playwright test
fi
