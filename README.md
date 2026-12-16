# LIE — Learning Intelligence Engine

LIE is a full-stack learning platform with Google sign-in, role-based access (student/teacher/admin), classrooms/quizzes, and APEX personalized learning (material upload, background indexing, AI-generated quiz decks, mastery tracking).

## Demo

[![Watch the LIE demo video](./docs/assets/lie-demo-preview.png)](./LIE_DEMO.mp4)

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

## Deployment (GitHub Actions -> GHCR -> EC2 pull)

### Flow
1. Push to `main` triggers `backend-ci.yml` (lint/test). On push it also builds and pushes backend image to GHCR (`:latest` + `:sha`).
2. EC2 cron runs `infra/deploy.sh` every 2 minutes (pull-based): login GHCR, pull `:latest`, skip if digest unchanged, run `prisma migrate deploy`, then `docker compose up -d`.
3. Nginx proxies `80/443 -> 127.0.0.1:3000`.

No GitHub-to-EC2 SSH is required.

### EC2 setup (summary)
- Install Docker + Nginx + Certbot.
- Put `infra/docker-compose.prod.yml`, `infra/deploy.sh`, and prod `backend.env` in `~/lie`.
- Create `~/lie/.deploy.env`:
  ```env
  IMAGE=ghcr.io/<owner>/<repo>-backend:latest
  GHCR_USERNAME=<github-username>
  GHCR_TOKEN=<pat-with-read:packages>
  APP_DIR=/home/ubuntu/lie
  ```
- Add cron:
  ```cron
  */2 * * * * cd /home/ubuntu/lie && APP_DIR=/home/ubuntu/lie /home/ubuntu/lie/deploy.sh >> /home/ubuntu/lie/deploy.log 2>&1
  ```
- Configure Nginx (`infra/nginx-backend.conf`) + certbot for `api.example.com`.

Full commands: `docs/DEPLOYMENT.md`.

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
