#!/usr/bin/env bash
# Ask the passive tree from the command line (live official export, Docker).
# Usage: scripts/tree-query.sh <preset|keyword> [ref] [--counts]
#        scripts/tree-query.sh --answer <slug> [--for kind,kind] [--counts]   check an analysed answer file
#   preset: companions   keyword: letters/digits/space/_/-   ref: branch or commit sha   slug: a-z0-9-   kind: a-z
# Params are data only: validated, then passed quoted as argv — never executed.
set -euo pipefail
source "$(dirname "$0")/_docker.sh"

counts=""; forl=""; args=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --counts) counts="--counts" ;;
    --for) forl="${2:-}"; shift
           [[ "$forl" =~ ^[a-z,]{0,60}$ ]] || { echo "--for must be kinds like companion,temporary" >&2; exit 2; } ;;
    *) args+=("$1") ;;
  esac
  shift
done
[ "${#args[@]}" -gt 0 ] || { sed -n '2,5p' "$0" >&2; exit 2; }

if [ "${args[0]}" = "--answer" ]; then
  slug="${args[1]:-}"
  [[ "$slug" =~ ^[a-z0-9][a-z0-9-]{0,59}$ ]] || { echo "invalid answer name: $slug" >&2; exit 2; }
  in_docker -- node tools/tree/cli.mjs --answer "$slug" ${forl:+--for "$forl"} ${counts:+"$counts"}
else
  q="${args[0]}"; ref="${args[1]:-main}"
  [[ "$q" =~ ^[A-Za-z0-9\ _-]{1,40}$ ]] || { echo "query must be 1-40 chars of letters, digits, space, _ or -" >&2; exit 2; }
  [[ "$ref" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || { echo "invalid ref: $ref" >&2; exit 2; }
  in_docker -- node tools/tree/cli.mjs "$q" "$ref" ${counts:+"$counts"}
fi
