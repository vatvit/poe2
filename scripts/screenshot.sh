#!/usr/bin/env bash
# Screenshot the tree page with a question, against the live official export (Docker).
# Usage: scripts/screenshot.sh <preset|keyword> [out.png]   (default out: test-results/tree-<query>.png)
#        scripts/screenshot.sh --answer <slug> [out.png]      (default out: test-results/answer-<slug>.png)
# Params are data only: validated, then passed quoted as argv.
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

mode=q
if [ "${1:-}" = "--answer" ]; then mode=answer; shift; fi
q="${1:-}"
[[ "$q" =~ ^[A-Za-z0-9_-]{1,40}$ ]] || { echo "query/answer must be 1-40 chars of letters, digits, _ or -" >&2; exit 2; }
if [ "$mode" = answer ]; then out="${2:-test-results/answer-$q.png}"; else out="${2:-test-results/tree-$q.png}"; fi
[[ "$out" =~ ^test-results/[A-Za-z0-9._-]+\.png$ ]] || { echo "out must be test-results/<name>.png" >&2; exit 2; }
mkdir -p "$PROJECT_ROOT/test-results"
in_docker --ipc=host -- node scripts/screenshot.mjs "$mode" "$q" "$out"
echo "saved $out"
