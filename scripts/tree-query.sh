#!/usr/bin/env bash
# Ask the passive tree from the command line (live official export, Docker).
# Usage: scripts/tree-query.sh <preset|keyword> [ref] [--counts]   keyword sweep (Claude's first step)
#        scripts/tree-query.sh --check                              knowledge base: problems + unclassified lines
#        scripts/tree-query.sh --filter '<f.who=…&f.effect=…>' [--counts]   what the page shows for a filter
#   preset: companions   keyword: letters/digits/space/_/-   ref: branch or commit sha   filter: a-z 0-9 . = , & ? -
# Params are data only: validated, then passed quoted as argv — never executed.
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

counts=""; args=()
for a in "$@"; do
  if [ "$a" = "--counts" ]; then counts="--counts"; else args+=("$a"); fi
done
[ "${#args[@]}" -gt 0 ] || { sed -n '2,6p' "$0" >&2; exit 2; }

case "${args[0]}" in
  --check) in_docker -- node tools/tree/cli.mjs --check ;;
  --filter)
    f="${args[1]:-}"; filter_re='^[a-z0-9.=,&?-]{0,255}$'
    [[ "$f" =~ $filter_re ]] || { echo "filter must be URL params like f.who=companion&f.effect=life" >&2; exit 2; }
    in_docker -- node tools/tree/cli.mjs --filter "$f" ${counts:+"$counts"} ;;
  *)
    q="${args[0]}"; ref="${args[1]:-main}"
    [[ "$q" =~ ^[A-Za-z0-9\ _-]{1,40}$ ]] || { echo "query must be 1-40 chars of letters, digits, space, _ or -" >&2; exit 2; }
    [[ "$ref" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || { echo "invalid ref: $ref" >&2; exit 2; }
    in_docker -- node tools/tree/cli.mjs "$q" "$ref" ${counts:+"$counts"} ;;
esac
