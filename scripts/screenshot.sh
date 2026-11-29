#!/usr/bin/env bash
# Screenshot the tree page with a question, against the live official export (Docker).
# Usage: scripts/screenshot.sh [--zoom N] <preset|keyword> [out.png]   (default out: test-results/tree-<query>.png)
#        scripts/screenshot.sh [--zoom N] --answer <slug> [out.png]      (default out: test-results/answer-<slug>.png)
# --zoom N (1-40): centre on the first listed passive and zoom in N times, to see the node art.
# Params are data only: validated, then passed quoted as argv.
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

zoom=1
if [ "${1:-}" = "--zoom" ]; then zoom="${2:-}"; shift 2 || true; fi
[[ "$zoom" =~ ^([1-9]|[1-3][0-9]|40)$ ]] || { echo "--zoom must be a whole number 1-40" >&2; exit 2; }
mode=q
if [ "${1:-}" = "--answer" ]; then mode=answer; shift; fi
q="${1:-}"
[[ "$q" =~ ^[A-Za-z0-9_-]{1,40}$ ]] || { echo "query/answer must be 1-40 chars of letters, digits, _ or -" >&2; exit 2; }
if [ "$mode" = answer ]; then out="${2:-test-results/answer-$q.png}"; else out="${2:-test-results/tree-$q.png}"; fi
[[ "$out" =~ ^test-results/[A-Za-z0-9._-]+\.png$ ]] || { echo "out must be test-results/<name>.png" >&2; exit 2; }
mkdir -p "$PROJECT_ROOT/test-results"
in_docker --ipc=host -- node scripts/screenshot.mjs "$mode" "$q" "$out" "$zoom"
echo "saved $out"
