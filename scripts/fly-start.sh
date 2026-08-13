#!/bin/sh
set -eu

mode="${1:-server}"

case "$mode" in
  server)
    export MEDUSA_WORKER_MODE=server
    export DISABLE_MEDUSA_ADMIN="${DISABLE_MEDUSA_ADMIN:-false}"
    echo "Running database migrations..."
    node packages/cli/medusa-cli/cli.js db:migrate
    echo "Starting Medusa server..."
    exec node packages/cli/medusa-cli/cli.js start
    ;;
  worker)
    export MEDUSA_WORKER_MODE=worker
    export DISABLE_MEDUSA_ADMIN=true
    echo "Starting Medusa worker..."
    exec node packages/cli/medusa-cli/cli.js start
    ;;
  *)
    echo "Unknown Fly process: $mode" >&2
    exit 1
    ;;
esac
