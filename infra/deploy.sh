#!/usr/bin/env bash
set -euo pipefail

# Deploy LIE backend on EC2 (pulls image from GHCR and runs via Docker Compose).
#
# Required env:
#   IMAGE          Full image ref, e.g. ghcr.io/owner/repo-backend:sha-<commit> (or :latest)
#   GHCR_USERNAME  GitHub username for GHCR login
#   GHCR_TOKEN     GitHub token/PAT with read:packages
#
# Optional env:
#   APP_DIR        Directory containing backend.env and docker-compose.prod.yml (default: ~/lie)
#   COMPOSE_FILE   Compose file name in APP_DIR (default: docker-compose.prod.yml)
#   ENV_FILE       Env file name in APP_DIR (default: backend.env)
#   SKIP_MIGRATE   Set to "true" to skip prisma migrate deploy

APP_DIR="${APP_DIR:-$HOME/lie}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-backend.env}"
SKIP_MIGRATE="${SKIP_MIGRATE:-false}"

log() { printf '\n[%s] %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*"; }
die() { echo "ERROR: $*" >&2; exit 1; }

[[ -n "${IMAGE:-}" ]] || die "IMAGE is required (e.g. ghcr.io/<owner>/<repo>-backend:latest)"
[[ -n "${GHCR_USERNAME:-}" ]] || die "GHCR_USERNAME is required"
[[ -n "${GHCR_TOKEN:-}" ]] || die "GHCR_TOKEN is required"

command -v docker >/dev/null 2>&1 || die "docker is not installed"
docker compose version >/dev/null 2>&1 || die "docker compose plugin is not installed"

cd "$APP_DIR" || die "APP_DIR not found: $APP_DIR"
[[ -f "$COMPOSE_FILE" ]] || die "Missing $COMPOSE_FILE in $APP_DIR"
[[ -f "$ENV_FILE" ]] || die "Missing $ENV_FILE in $APP_DIR"

log "Logging in to GHCR"
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USERNAME" --password-stdin

log "Pulling image: $IMAGE"
docker pull "$IMAGE"

if [[ "$SKIP_MIGRATE" != "true" ]]; then
  log "Running database migrations"
  docker run --rm --env-file "$APP_DIR/$ENV_FILE" "$IMAGE" npm run db:deploy
else
  log "Skipping migrations (SKIP_MIGRATE=true)"
fi

log "Starting services"
export BACKEND_IMAGE="$IMAGE"
docker compose -f "$COMPOSE_FILE" up -d --remove-orphans

log "Cleaning old images"
docker image prune -f || true

log "Running containers"
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'

log "Health check (local)"
if command -v curl >/dev/null 2>&1; then
  for i in 1 2 3 4 5; do
    if curl -fsS "http://127.0.0.1:${PORT:-3000}/api/v1/health" >/dev/null; then
      log "Health OK"
      break
    fi
    sleep 2
  done
fi

log "Deploy complete: $IMAGE"
