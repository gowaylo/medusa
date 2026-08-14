#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MEDUSA_REPO="${MEDUSA_REPO:-$(cd "$SCRIPT_DIR/.." && pwd)}"

INSTANCE_NAME="${1:-wayloecommerce}"
API_PORT="${2:-9001}"

IMAGE_NAME="${MEDUSA_IMAGE:-waylo/medusa:local}"
CONTAINER_NAME="${MEDUSA_CONTAINER:-medusa-${INSTANCE_NAME}}"
ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-demo@example.com}"
ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD:-1234}"
POSTGRES_HOST="${POSTGRES_HOST:-host.docker.internal}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-postgres}"
REDIS_HOST="${REDIS_HOST:-host.docker.internal}"
REDIS_PORT="${REDIS_PORT:-6379}"
HEALTH_TIMEOUT_SECONDS="${MEDUSA_HEALTH_TIMEOUT_SECONDS:-120}"

secret() {
  openssl rand -hex 32
}

JWT_SECRET="${MEDUSA_JWT_SECRET:-$(secret)}"
COOKIE_SECRET="${MEDUSA_COOKIE_SECRET:-$(secret)}"

echo "Waiting for external Postgres at ${POSTGRES_HOST}:${POSTGRES_PORT}..."
until docker run --rm --add-host host.docker.internal:host-gateway \
  -e PGPASSWORD="$POSTGRES_PASSWORD" postgres:16-alpine \
  pg_isready -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" >/dev/null 2>&1; do
  sleep 1
done

echo "Creating Medusa database if needed: ${INSTANCE_NAME}"
if ! docker run --rm --add-host host.docker.internal:host-gateway \
  -e PGPASSWORD="$POSTGRES_PASSWORD" postgres:16-alpine \
  psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${INSTANCE_NAME}'" | grep -q 1; then
  docker run --rm --add-host host.docker.internal:host-gateway \
    -e PGPASSWORD="$POSTGRES_PASSWORD" postgres:16-alpine \
    createdb -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" "$INSTANCE_NAME"
fi

echo "Building Medusa image: ${IMAGE_NAME}"
cd "$MEDUSA_REPO"
DOCKER_BUILDKIT=1 docker build -t "$IMAGE_NAME" .

echo "Replacing existing container if present: ${CONTAINER_NAME}"
docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true

echo "Starting Medusa API + Admin..."
docker run -d \
  --name "$CONTAINER_NAME" \
  --add-host host.docker.internal:host-gateway \
  -p "${API_PORT}:9000" \
  -e NODE_ENV=production \
  -e PORT=9000 \
  -e DATABASE_URL="postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${POSTGRES_PORT}/${INSTANCE_NAME}" \
  -e DATABASE_SSL=false \
  -e REDIS_URL="redis://${REDIS_HOST}:${REDIS_PORT}" \
  -e JWT_SECRET="$JWT_SECRET" \
  -e COOKIE_SECRET="$COOKIE_SECRET" \
  -e COOKIE_SECURE=false \
  -e STORE_CORS="/http:\/\/.*/" \
  -e ADMIN_CORS="/http:\/\/.*/" \
  -e AUTH_CORS="/http:\/\/.*/" \
  -e MEDUSA_WORKER_MODE=server \
  -e DISABLE_MEDUSA_ADMIN=false \
  "$IMAGE_NAME"

echo "Waiting for Medusa health..."
start_time="$(date +%s)"
until curl -sf "http://localhost:${API_PORT}/health" >/dev/null 2>&1; do
  if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "Medusa container exited before health check passed." >&2
    docker logs "$CONTAINER_NAME" >&2 || true
    exit 1
  fi

  now="$(date +%s)"
  if [ $((now - start_time)) -ge "$HEALTH_TIMEOUT_SECONDS" ]; then
    echo "Medusa did not become healthy within ${HEALTH_TIMEOUT_SECONDS}s." >&2
    docker logs "$CONTAINER_NAME" >&2 || true
    exit 1
  fi

  sleep 1
done

echo "Creating initial Medusa admin user: ${ADMIN_EMAIL}"
docker exec -w /server/runtime "$CONTAINER_NAME" \
  node /server/packages/cli/medusa-cli/cli.js user \
  -e "$ADMIN_EMAIL" \
  -p "$ADMIN_PASSWORD" ||
  echo "Admin user may already exist; continuing."

cat <<INFO

Medusa started.

Instance:
  name:      ${INSTANCE_NAME}
  api:       http://localhost:${API_PORT}
  admin:     http://localhost:${API_PORT}/app
  database:  ${INSTANCE_NAME}
  redis:     redis://${REDIS_HOST}:${REDIS_PORT}
  image:     ${IMAGE_NAME}
  container: ${CONTAINER_NAME}
  admin user: ${ADMIN_EMAIL}
  admin pass: ${ADMIN_PASSWORD}

Check:
  docker logs -f ${CONTAINER_NAME}
  curl http://localhost:${API_PORT}/health

Waylo medusa_settings attrs:
%{
  "name" => "${INSTANCE_NAME}",
  "base_url" => "http://localhost:${API_PORT}",
  "admin_url" => "http://localhost:${API_PORT}/app",
  "publishable_key" => "",
  "admin_token_encrypted" => "",
  "metadata" => %{
    "image" => "${IMAGE_NAME}",
    "container_name" => "${CONTAINER_NAME}",
    "database_name" => "${INSTANCE_NAME}",
    "api_port" => ${API_PORT}
  }
}

INFO
