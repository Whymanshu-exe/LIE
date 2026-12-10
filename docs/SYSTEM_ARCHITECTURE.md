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

## Reference application diagram (detailed)

```mermaid
flowchart LR
    subgraph CLIENT["Client"]
        U["User Browser<br/>(Student / Teacher / Admin)"]
    end

    subgraph FE["Frontend (Vercel)"]
        SPA["React + Vite SPA<br/>lie.hiimanshu.me<br/>axios withCredentials:true"]
    end

    subgraph EDGE["Edge / Proxy (EC2 Ubuntu)"]
        NGX["Nginx Reverse Proxy<br/>TLS terminate<br/>api.hiimanshu.me -> 127.0.0.1:3000<br/>TRUST_PROXY=true"]
    end

    subgraph BE["Backend (Docker: lie-backend image)"]
        API["Express 5 REST API<br/>node src/server.js :3000<br/>/api/v1/*"]
        MODS["Modules:<br/>auth, users, classrooms,<br/>education/quizzes, teacher-access,<br/>APEX, badges, health"]
        WRK["Worker<br/>node src/worker.js<br/>BullMQ consumers<br/>ingestion + deck generation"]
    end

    subgraph DATA["Data Stores"]
        PG[("PostgreSQL<br/>Prisma ORM<br/>source of truth")]
        RD[("Redis (Docker)<br/>BullMQ queue, cache,<br/>rate limiting")]
    end

    subgraph EXT["External Services"]
        GOOG["Google Identity Services<br/>ID token verification"]
        GEM["Gemini API<br/>deck generation / explanations"]
        B2[("Backblaze B2<br/>private bucket<br/>badge SVGs")]
    end

    U -->|"loads SPA (HTTPS)"| SPA
    U -.->|"Google sign-in -> ID token"| GOOG
    SPA -->|"HTTPS JSON + HttpOnly cookie<br/>(CORS: lie.hiimanshu.me only)"| NGX
    NGX -->|"HTTP proxy<br/>X-Forwarded-* headers"| API
    API --- MODS
    API -->|"verify ID token"| GOOG
    API -->|"SQL via Prisma<br/>users, sessions, content, decks"| PG
    API -->|"enqueue jobs,<br/>cache, rate limit"| RD
    RD -->|"dequeue jobs"| WRK
    WRK -->|"SQL via Prisma<br/>chunks, decks, job status"| PG
    WRK -->|"prompt + retrieved chunks<br/>(HTTPS)"| GEM
    API -->|"generate signed download URL"| B2
    U -.->|"fetch badge SVG via signed URL"| B2

    classDef sec fill:#fff4e5,stroke:#e08a00,color:#222
    class NGX,B2 sec
```

### Reference deployment diagram (detailed)

```mermaid
flowchart LR
    subgraph DEV["Developer"]
        D["Developer<br/>push / merge to main"]
    end

    subgraph GH["GitHub"]
        REPO["Repository<br/>(main branch)"]
        GHA["GitHub Actions<br/>backend-ci.yml<br/>lint -> test -> build"]
        GHCR[("GHCR<br/>ghcr.io/OWNER/lie-backend<br/>:latest + :sha")]
    end

    subgraph VERCEL["Frontend Hosting"]
        VC["Vercel<br/>build Vite SPA<br/>lie.hiimanshu.me<br/>(assumed: Git integration auto-deploy)"]
    end

    subgraph EC2["AWS EC2 (Ubuntu)"]
        CRON["cron: every 2 min<br/>runs deploy.sh"]
        DEPLOY["deploy.sh<br/>1. docker pull :latest<br/>2. compare digest -> skip if unchanged<br/>3. prisma migrate deploy<br/>4. docker compose up -d"]
        ENV["backend.env<br/>(prod secrets, on host only)"]
        subgraph DC["Docker Compose"]
            BEC["backend<br/>server.js :3000"]
            WKC["worker<br/>worker.js"]
            RDC["redis"]
        end
        NG["Nginx + TLS<br/>api.hiimanshu.me -> 127.0.0.1:3000"]
    end

    DB[("PostgreSQL<br/>prod database")]

    D -->|"git push / PR merge"| REPO
    REPO -->|"trigger on push to main"| GHA
    GHA -->|"docker build + push<br/>(GITHUB_TOKEN auth)"| GHCR
    REPO -.->|"frontend changes<br/>(assumed: Git integration)"| VC
    CRON --> DEPLOY
    DEPLOY -->|"pull image (poll, no inbound webhook)"| GHCR
    ENV -->|"env_file"| DC
    DEPLOY -->|"migrations BEFORE restart"| DB
    DEPLOY -->|"recreate containers"| DC
    NG --> BEC
    BEC --> DB
    WKC --> DB
    BEC --- RDC
    WKC --- RDC

    classDef sec fill:#fff4e5,stroke:#e08a00,color:#222
    class ENV,NG sec
```
