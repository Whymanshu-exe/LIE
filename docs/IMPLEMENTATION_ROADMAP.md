# Implementation Roadmap

## Completed

### Phase 1 - Secure Backend Foundation

- Standard API response envelope.
- `/api/v1` routing with legacy `/api` compatibility.
- Helmet, CORS, JSON limits, request IDs, and structured request logs.
- Centralized 404 and error responses.
- General request rate limiting.
- Zod-based validation middleware.
- PostgreSQL health checking.
- Graceful server shutdown.

## Completed

### Phase 2 - Database and Authentication

- Additive Prisma schema and initial migration applied for users, sessions, and classrooms.
- Google Identity Services ID-token verification and database-backed session code implemented.
- Student-default role policy and teacher promotion CLI implemented.
- Classroom ownership and enrollment endpoints implemented.
- Frontend Google sign-in is wired and verified in the local environment.
- Live classroom membership and teacher-permission flow still needs end-to-end verification.

## In progress

### Phase 3 - Core Learning and Assessment MVP

- Teacher access requests, verified-admin review, and teacher-role approval workflow.
- Teacher and student dashboards with database-backed metrics.
- Teacher classroom, subject, topic, and MCQ quiz management.
- Student quiz attempts, confidence capture, scoring, explanations, and attempt history.
- Apply the additive Phase 3 migration only after approving deployment to the hosted database.

Topic-wise analysis, personalized recommendations, and advanced teacher analytics remain later phases.
