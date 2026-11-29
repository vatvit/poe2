#!/usr/bin/env bash
# Serve the tools on http://localhost:$POE2_PORT (Docker; port in scripts/ports.env). Open /tree/
# Usage: scripts/serve.sh      (Ctrl-C to stop)
set -euo pipefail
source "$(dirname "$0")/_docker.sh"
PORT="$POE2_PORT"
echo "open http://localhost:$PORT/tree/?answer=minions"
in_docker -p "127.0.0.1:$PORT:$PORT" --name poe2-tools-serve -- node scripts/static-server.mjs "$PORT"
