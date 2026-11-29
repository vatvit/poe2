#!/usr/bin/env bash
# Screenshot the tree page with a question, against the live official export (Docker).
# Usage: scripts/screenshot.sh [--zoom N] <answer slug | -> [out.png]   (default out: test-results/answer-<slug>.png)
# '-' = the bare tree, no answer (zoom then centres on the middle of the tree).
# --zoom N (1-40): centre on the first listed passive and zoom in N times, to see the node art.
# Params are data only: validated, then passed quoted as argv.
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

zoom=1
if [ "${1:-}" = "--zoom" ]; then zoom="${2:-}"; shift 2 || true; fi
[[ "$zoom" =~ ^([1-9]|[1-3][0-9]|40)$ ]] || { echo "--zoom must be a whole number 1-40" >&2; exit 2; }
slug="${1:-}"
[ "$slug" = "-" ] || [[ "$slug" =~ ^[a-z0-9][a-z0-9-]{0,59}$ ]] || { echo "answer slug must be a-z, 0-9 and -, or - for the bare tree" >&2; exit 2; }
out="${2:-test-results/answer-${slug/#-/bare}.png}"
[[ "$out" =~ ^test-results/[A-Za-z0-9._-]+\.png$ ]] || { echo "out must be test-results/<name>.png" >&2; exit 2; }
mkdir -p "$PROJECT_ROOT/test-results"
in_docker --ipc=host -- node scripts/screenshot.mjs "$slug" "$out" "$zoom"
echo "saved $out"
