# System Architecture

LIE is a modular monolith: a React/Vite frontend, an Express REST API, a background worker, PostgreSQL (Prisma), and Redis.

## Application architecture

```mermaid
flowchart TB
    subgraph Client["Client"]
        B[Browser\nStudent / Teacher / Admin]
    end

    subgraph Frontend["Frontend (React + Vite)"]
        FE[SPA Routes\nLanding / Login / Dashboard / Admin]
        AUTHC[Auth Context\nsession bootstrap]
    end

    subgraph Backend["Backend (Express 5, Node 20)"]
        API[REST API /api/v1/*]
        MW[Middleware\nHelmet, CORS, cookie parser,\nrate limit, validation, request ID]
        MOD[Modules\nauth, users, classrooms, education,\nteacher-access, apex, badges, health]
        SVC[Services / Domain Logic]
    end

    subgraph Data["Data & Async"]
        PG[(PostgreSQL\nPrisma ORM, pgvector)]
        R[(Redis\nBullMQ queue, cache, rate limits)]
        W[APEX Worker\nmaterial ingestion + deck generation]
    end

    subgraph External["External Services"]
        G[Google Identity Services\nID token verification]
        AI[Gemini API\ndeck generation / explanations]
    end

    B --> FE
    FE -->|HTTPS, cookie session, JSON| API
    API --> MW --> MOD --> SVC
    SVC --> PG
    SVC --> R
    SVC --> G
    R <--> W
    W --> PG
    W --> AI
```

### Key components

| Component | Responsibility |
|---|---|
| Frontend | React SPA; Google sign-in UI; student/teacher/admin dashboards; calls `/api` with credentials. |
| API | Express app (`backend/src/app.js`) exposing `/api/v1/*`; session auth, RBAC, validation, health. |
| Worker | Separate process (`backend/src/worker.js`) consuming BullMQ jobs for APEX ingestion/generation. |
| PostgreSQL | Source of truth for users/sessions/classrooms/quizzes/mastery/materials/decks. |
| Redis | Queue transport, APEX cache/rate-limit support. |
| Google | Verifies Google ID token (`sub`, email, verified email, audience). |
| Gemini | Generates/validates learning deck content and explanations (worker-side). |

## Authentication flow

1. Frontend receives a Google Identity Services ID token (public `VITE_GOOGLE_CLIENT_ID`).
2. Frontend sends token to `POST /api/v1/auth/google`.
3. Backend verifies signature/audience/issuer/subject/verified-email with Google.
4. Backend creates or loads user (first-time default role: `STUDENT`).
5. Backend creates a DB-backed session and sets a signed JWT in an `HttpOnly`, `SameSite=Lax` cookie.
6. Protected requests verify JWT + load session/user from PostgreSQL; role checks use DB role.
7. Logout deletes the session and clears the cookie.

No application JWT is stored in browser local/session storage. Teacher accounts are promoted by trusted operator/admin workflow; public users cannot self-assign teacher role.

## APEX flow (async)

1. Teacher/student uploads material (`POST /api/v1/apex/materials`).
2. API stores metadata/file and enqueues ingestion job.
3. Worker extracts/chunks/indexes material.
4. Student requests deck generation (`POST /api/v1/apex/student/decks/generate`) -> job queued/returned.
5. Worker retrieves relevant chunks, calls Gemini, validates structured output, stores deck.
6. Student polls job / fetches saved deck.

## Deployment architecture

```mermaid
flowchart TB
    Dev[Developer push to main] --> GH[GitHub Actions]

    subgraph CI["CI"]
        CI1[backend-ci.yml\ninstall + prisma generate/validate\nlint + test + docker build]
        PUSH[on push to main:\npush image to GHCR\n(:latest + :sha)]
    end

    GH --> CI1 --> PUSH
    PUSH --> GHCR[(GHCR\nghcr.io/<owner>/<repo>-backend:latest)]

    subgraph EC2["AWS EC2 (Ubuntu)"]
        CRON[Cron every 2 min\ninfra/deploy.sh]
        NGINX[Nginx :80/:443\nTLS certbot\nreverse proxy]
        subgraph Compose["Docker Compose (prod)"]
            API2[backend container\nnode src/server.js\n127.0.0.1:3000]
            W2[worker container\nnode src/worker.js]
            R2[(redis:7-alpine)]
        end
        ENV[/backend.env + .deploy.env/]
    end

    User[Users / Frontend] -->|HTTPS api.example.com| NGINX
    NGINX -->|proxy_pass| API2
    CRON -->|docker pull :latest\ndigest changed?| GHCR
    CRON -->|migrate + compose up| Compose
    API2 --> R2
    W2 --> R2
    API2 --> PG2[(PostgreSQL / RDS)]
    W2 --> PG2
    API2 --- ENV
    W2 --- ENV
    W2 --> Gemini[Gemini API]
    API2 --> Google[Google Identity]
```

### Production runtime notes

- Only ports `22/80/443` are public; backend binds `127.0.0.1:3000`.
- Nginx terminates TLS and forwards `X-Forwarded-*`; backend runs with `TRUST_PROXY=true`.
- Deploy runs `prisma migrate deploy` using the new image before `docker compose up -d`.
- Same image is used for API and worker (different command).
- `backend.env` on EC2 holds secrets/DB/Redis/Google/AI config (not committed).
