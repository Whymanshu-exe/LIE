# Implementation Roadmap

## Current snapshot

- **Foundation/Auth**: API envelope, `/api/v1`, security middleware, PostgreSQL health, Google ID-token auth, DB sessions, RBAC.
- **Core product**: classrooms/membership, subjects/topics/quizzes/attempts, teacher-access request/admin approval, profile, dashboard summaries.
- **APEX**: knowledge graph + mastery, material upload/indexing, async learning-deck generation, student deck workspace, AI usage tracking.
- **Platform/Delivery**: Dockerized backend, GitHub Actions CI, GHCR image publish, EC2 deploy workflow + Nginx prod compose.

## Completed

### Phase 1 - Secure Backend Foundation
- Standard API response envelope.
- `/api/v1` routing with legacy `/api` compatibility.
- Helmet, CORS, JSON limits, request IDs, structured request logs.
- Centralized 404/error responses.
- Rate limiting and Zod validation middleware.
- PostgreSQL health checking and graceful shutdown.

### Phase 2 - Database and Authentication
- Prisma schema/migrations for users, sessions, classrooms.
- Google ID-token verification + DB-backed session cookie auth.
- Student-default role policy and teacher promotion/admin approval flow.
- Classroom ownership/enrollment endpoints.

### Phase 3 - Core Learning and Assessment MVP
- Teacher/student dashboards with DB-backed metrics.
- Teacher classroom/subject/topic/MCQ quiz management.
- Student quiz attempts, confidence capture, scoring, explanations, attempt history.
- Classroom materials and analytics/report endpoints.

### Phase 4 - APEX / Intelligence
- Topic prerequisite graph and mastery summaries.
- Material upload, chunking/indexing, and background jobs (BullMQ/Redis worker).
- Personalized learning deck generation (Gemini) with job status/polling.
- Badges and learning workspace UI.

## Ongoing / next

- End-to-end production verification across frontend + backend environments.
- Observability/alerts (job failures, AI errors, latency).
- Further recommendation quality and analytics depth.
- Backup/restore and operational runbooks for DB/Redis.
