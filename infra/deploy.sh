#!/usr/bin/env bash
set -euo pipefail

# Pull-based deploy for EC2 (cron-friendly).
# Logs into GHCR, pulls IMAGE, runs migrations, restarts compose only when image changes.
#
# Required env (or set in DEPLOY_ENV_FILE):
#   IMAGE          e.g. ghcr.io/<owner>/<repo>-backend:latest
#
# Auth (required for private GHCR package; optional for public package):
#   GHCR_USERNAME  GitHub username
#   GHCR_TOKEN     PAT with read:packages (or leave unset/REPLACE_WITH_GITHUB_PAT_READ_PACKAGES for public)
#
# Optional:
#   APP_DIR        default: ~/lie
#   COMPOSE_FILE   default: docker-compose.prod.yml
#   ENV_FILE       default: backend.env
#   DEPLOY_ENV_FILE default: $APP_DIR/.deploy.env (sourced if present)
#   SKIP_MIGRATE   default: false
#   FORCE_DEPLOY   default: false (deploy even if digest unchanged)

APP_DIR="${APP_DIR:-$HOME/lie}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-backend.env}"
DEPLOY_ENV_FILE="${DEPLOY_ENV_FILE:-$APP_DIR/.deploy.env}"

# Load optional deploy secrets/config (IMAGE/GHCR_*/etc.)
if [[ -f "$DEPLOY_ENV_FILE" ]]; then
  # shellcheck disable=SC1090
  source "$DEPLOY_ENV_FILE"
fi

SKIP_MIGRATE="${SKIP_MIGRATE:-false}"
FORCE_DEPLOY="${FORCE_DEPLOY:-false}"
LOCK_FILE="${LOCK_FILE:-/tmp/lie-deploy.lock}"

log() { printf '[%s] %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$*"; }
die() { echo "ERROR: $*" >&2; exit 1; }

[[ -n "${IMAGE:-}" ]] || die "IMAGE is required (e.g. ghcr.io/<owner>/<repo>-backend:latest)"
command -v docker >/dev/null 2>&1 || die "docker is not installed"
docker compose version >/dev/null 2>&1 || die "docker compose plugin is not installed"

mkdir -p "$(dirname "$LOCK_FILE")"
exec 9>"$LOCK_FILE"
flock -n 9 || { log "Another deploy is running; exiting."; exit 0; }

cd "$APP_DIR" || die "APP_DIR not found: $APP_DIR"
[[ -f "$COMPOSE_FILE" ]] || die "Missing $COMPOSE_FILE in $APP_DIR"
[[ -f "$ENV_FILE" ]] || die "Missing $ENV_FILE in $APP_DIR"

if [[ -n "${GHCR_TOKEN:-}" && "${GHCR_TOKEN}" != "REPLACE_WITH_GITHUB_PAT_READ_PACKAGES" ]]; then
  [[ -n "${GHCR_USERNAME:-}" ]] || die "GHCR_USERNAME is required when GHCR_TOKEN is set"
  log "Logging in to GHCR"
  echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USERNAME" --password-stdin >/dev/null
else
  log "Skipping GHCR login (no token/public image)"
fi

old_digest="$(docker image inspect --format='{{index .RepoDigests 0}}' "$IMAGE" 2>/dev/null || true)"

log "Pulling image: $IMAGE"
docker pull "$IMAGE" >/dev/null

new_digest="$(docker image inspect --format='{{index .RepoDigests 0}}' "$IMAGE" 2>/dev/null || true)"
if [[ "$FORCE_DEPLOY" != "true" && -n "$new_digest" && "$old_digest" == "$new_digest" ]]; then
  log "No new image (digest unchanged). Skipping."
  exit 0
fi

log "New image detected: ${new_digest:-unknown}"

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
docker image prune -f >/dev/null || true

log "Running containers"
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'

log "Health check"
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS "http://127.0.0.1:${PORT:-3000}/api/v1/health" >/dev/null 2>&1; then
    log "Health OK"
    exit 0
  fi
  sleep 2
done

log "WARNING: health check did not pass yet (containers may still be starting)"
docker compose -f "$COMPOSE_FILE" logs --tail=50 backend || true
exit 1
