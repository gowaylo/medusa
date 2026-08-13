#!/bin/sh
set -eu

mode="${1:-server}"
cli="/server/packages/cli/medusa-cli/cli.js"
runtime_dir="/server/runtime"

case "$mode" in
  server)
    export MEDUSA_WORKER_MODE=server
    export DISABLE_MEDUSA_ADMIN="${DISABLE_MEDUSA_ADMIN:-false}"
    cd "$runtime_dir"
    echo "Running database migrations..."
    node "$cli" db:migrate
    echo "Starting Medusa server..."
    exec node "$cli" start
    ;;
  worker)
    export MEDUSA_WORKER_MODE=worker
    export DISABLE_MEDUSA_ADMIN=true
    cd "$runtime_dir"
    echo "Starting Medusa worker..."
    exec node "$cli" start
    ;;
  *)
    echo "Unknown Fly process: $mode" >&2
    exit 1
    ;;
esac
