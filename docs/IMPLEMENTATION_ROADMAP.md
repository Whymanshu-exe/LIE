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

## Next

### Phase 2 - Database and Authentication (in progress)

- Additive Prisma schema and initial migration prepared for users, sessions, and classrooms.
- Google Identity Services ID-token verification and database-backed session code implemented.
- Student-default role policy and teacher promotion CLI implemented.
- Classroom ownership and enrollment endpoints implemented.
- Frontend Google sign-in is wired; finish by configuring client IDs and applying the migration.

Do not continue to Phase 3 until the initial migration has been applied and Google sign-in/classroom access have been verified against the configured environment.
