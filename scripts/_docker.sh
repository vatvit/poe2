# Shared Docker runner for project scripts. Source it, don't execute it.
# Every runtime (node, npm, playwright) runs inside this image, never on the host.

PW_IMAGE="mcr.microsoft.com/playwright:v1.57.0-jammy"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$PROJECT_ROOT/scripts/ports.env"

# in_docker [docker-run options...] -- <command> [args...]
# Mounts the project at /work and runs there as the host user (so created files aren't root-owned).
in_docker() {
  local opts=()
  while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do opts+=("$1"); shift; done
  [ "${1:-}" = "--" ] && shift
  docker run --rm --init \
    -v "$PROJECT_ROOT":/work -w /work \
    -e HOME=/tmp -e npm_config_cache=/tmp/.npm \
    -e POE2_PORT="$POE2_PORT" -e POE2_E2E_PORT="$POE2_E2E_PORT" -e POE2_SHOT_PORT="$POE2_SHOT_PORT" \
    --user "$(id -u):$(id -g)" \
    ${opts[@]+"${opts[@]}"} "$PW_IMAGE" "$@"   # bash 3.2-safe empty-array expansion
}
