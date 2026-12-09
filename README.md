# LIE — Learning Intelligence Engine

LIE is a full-stack learning platform with Google sign-in, role-based access (student/teacher/admin), classrooms/quizzes, and APEX personalized learning (material upload, background indexing, AI-generated quiz decks, mastery tracking).

## Features

- **Authentication & access**
  - Google ID-token sign-in (backend-verified), HTTP-only session cookie.
  - Roles: `STUDENT` (default), `TEACHER` (admin-provisioned). Admin allowlist via `ADMIN_EMAILS`.
  - Teacher access request flow + admin review page.
- **Classrooms & teaching**
  - Classroom creation/membership, subjects/topics, quizzes & attempts.
  - Classroom materials, analytics/reporting, student profiles.
- **APEX (learning intelligence)**
  - Upload learning material; background ingestion/chunking (Redis/BullMQ worker).
  - Personalized learning deck generation (AI) with job status/progress.
  - Knowledge graph/prerequisites, topic mastery summaries, answer explanations.
- **Badges & dashboard**
  - Student dashboard with learning workspace, analytics, and badges.
- **Platform**
  - Express 5 + Prisma/PostgreSQL (`pgvector`-enabled migration), Redis for queue/cache/rate limits.
  - Request IDs, Helmet, CORS (frontend origin), rate limiting, health endpoint.
  - Dockerized backend + CI/CD to GHCR and EC2 (Nginx reverse proxy).

## Repository layout

```text
backend/    Express API, Prisma schema/migrations, worker, tests
frontend/   React + Vite app
infra/      docker-compose (local/prod) and Nginx config
.github/    CI/CD workflows
```

## Architecture

- **Frontend (React/Vite)** calls API (`VITE_API_BASE_URL`, defaults to `/api`) with credentials.
- **Backend API** (`node src/server.js`) serves `/api/v1/*` (and legacy `/api/*` for health/auth).
- **Worker** (`node src/worker.js`) processes APEX background jobs (material ingestion, deck generation) via BullMQ/Redis.
- **PostgreSQL** is the source of truth (Prisma). **Redis** is used for queue/cache/rate limiting.
- **Production**: GH Actions builds image -> GHCR -> EC2 pulls image -> runs API+worker+Redis via Docker Compose behind Nginx.

## Local development

### Prerequisites
- Node.js 20+
- PostgreSQL (with `pgvector` support for migrations)
- Redis
- Google OAuth Web client (for sign-in)

### 1) Backend
```bash
cd backend
npm install
cp .env.example .env   # fill real values
npm run db:generate
npm run db:deploy
npm run dev            # API on :3000
npm run worker:dev     # separate terminal (APEX jobs)
```

### 2) Frontend
```bash
cd frontend
npm install
# create frontend/.env
npm run dev            # http://localhost:5173
```

`frontend/.env`:
```env
VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>.apps.googleusercontent.com
# optional when not using Vite proxy:
# VITE_API_BASE_URL=http://localhost:3000/api
```

### 3) Local with Docker (API + worker + Redis)
```bash
docker compose -f infra/docker-compose.yml up --build
```
Uses `backend/.env`. If `DATABASE_URL`/`REDIS_URL` in `.env` point to `localhost`, change them to host-reachable values for containers (e.g. `host.docker.internal`, or `redis://redis:6379` for the compose Redis). Run `npm run db:deploy` against the same DB before first start.

## Environment variables (backend)

See `backend/.env.example`. Key values:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string (`sslmode=require` for managed Postgres as needed) |
| `JWT_SECRET` | for auth | min 32 chars |
| `GOOGLE_CLIENT_ID` | for sign-in | must match frontend Google client |
| `FRONTEND_ORIGIN` | yes | exact frontend origin (CORS/cookies) |
| `REDIS_URL` | for APEX/rate-limit | required for worker/background jobs |
| `ADMIN_EMAILS` | no | comma-separated admin allowlist |
| `GEMINI_API_KEY` | for AI decks | enables APEX deck generation/explanations |
| `GEMINI_MODEL` / `GEMINI_TIMEOUT_MS` | no | AI model/timeout config |
| `TRUST_PROXY` | prod behind proxy | set `true` when behind Nginx/LB |
| `PORT` | no | default `3000` |

## Scripts (backend)

```bash
npm run dev          # API (nodemon)
npm run worker:dev   # worker (nodemon)
npm start            # API (node)
npm run worker       # worker (node)
npm test             # node --test
npm run lint         # syntax checks
npm run db:generate  # prisma generate
npm run db:deploy    # prisma migrate deploy
```

## API

- Health: `GET /api/v1/health` (and `/api/health`)
- Base: `/api/v1` (`/auth`, `/users`, `/classrooms`, `/teacher-access`, `/education`, `/apex`, `/badges`)

## Deployment (GitHub Actions -> GHCR -> EC2 + Nginx)

### Flow
1. Push to `main` (backend-related paths) triggers CI (`.github/workflows/backend-ci.yml`).
2. `backend-deploy.yml` builds `backend/Dockerfile`, pushes `ghcr.io/<owner>/<repo>-backend:sha-<commit>` to GHCR.
3. Workflow copies `infra/docker-compose.prod.yml` to EC2 and runs over SSH:
   - pulls image, runs `npm run db:deploy` with `backend.env`
   - starts/updates `backend` + `worker` + `redis` via Docker Compose.
4. Nginx proxies `80/443 -> 127.0.0.1:3000`.

### EC2 one-time setup
```bash
# packages
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg lsb-release ufw nginx certbot python3-certbot-nginx

# docker
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER && newgrp docker
sudo systemctl enable --now docker nginx

# app dir + env
mkdir -p ~/lie
nano ~/lie/backend.env   # add production env values
chmod 600 ~/lie/backend.env
```

Configure Nginx (`/etc/nginx/sites-available/lie-backend`, based on `infra/nginx-backend.conf`), then:
```bash
sudo ln -s /etc/nginx/sites-available/lie-backend /etc/nginx/sites-enabled/lie-backend
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.example.com
```

### GitHub Actions secrets (Environment: `production`)
- `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`, `EC2_SSH_PORT` (optional), `EC2_APP_DIR` (e.g. `/home/ubuntu/lie`)
- `GHCR_USERNAME`, `GHCR_TOKEN` (PAT with `read:packages` for EC2 pull)

### Manual deploy command (EC2)
```bash
cd ~/lie
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USERNAME" --password-stdin
docker pull ghcr.io/<owner>/<repo>-backend:sha-<commit>
docker run --rm --env-file ./backend.env ghcr.io/<owner>/<repo>-backend:sha-<commit> npm run db:deploy
BACKEND_IMAGE=ghcr.io/<owner>/<repo>-backend:sha-<commit> docker compose -f docker-compose.prod.yml up -d --remove-orphans
```

## Operations

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend --tail=100
docker compose -f docker-compose.prod.yml logs -f worker --tail=100
curl -i https://api.example.com/api/v1/health
```

Notes:
- Keep `3000` private; expose only Nginx `80/443`. Set `TRUST_PROXY=true` in production.
- Run migrations from a trusted release step (`db:deploy`) — never `migrate reset` on shared/prod DB.
- EC2 IMDSv2-only is fine for this deployment (no instance-metadata dependency in app deploy flow).
