#!/usr/bin/env bash
# Screenshot the tree page with a filter, against the live official export (Docker).
# Usage: scripts/screenshot.sh [--zoom N] <filter | -> <out.png>
#   filter: the page's URL params, e.g. 'f.who=companion&f.effect=life'; '-' = the bare tree
#   (zoom then centres on the middle of the tree). out: test-results/<name>.png
# --zoom N (1-40): centre on the first listed passive and zoom in N times, to see the node art.
# Params are data only: validated, then passed quoted as argv.
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

zoom=1
if [ "${1:-}" = "--zoom" ]; then zoom="${2:-}"; shift 2 || true; fi
[[ "$zoom" =~ ^([1-9]|[1-3][0-9]|40)$ ]] || { echo "--zoom must be a whole number 1-40" >&2; exit 2; }
filter="${1:-}"; out="${2:-}"
filter_re='^[a-z0-9.=,&?-]{1,255}$'      # macOS bash: a bound above 255 makes the regex invalid
[ "$filter" = "-" ] || [[ "$filter" =~ $filter_re ]] || { echo "filter must be URL params like f.who=companion&f.effect=life, or - for the bare tree" >&2; exit 2; }
[[ "$out" =~ ^test-results/[A-Za-z0-9._-]+\.png$ ]] || { echo "out must be test-results/<name>.png" >&2; exit 2; }
mkdir -p "$PROJECT_ROOT/test-results"
in_docker --ipc=host -- node scripts/screenshot.mjs "$filter" "$out" "$zoom"
echo "saved $out"
