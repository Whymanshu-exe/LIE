# System Architecture

The application uses a modular monolith: React/Vite frontend, Express REST API, PostgreSQL, and Prisma.

## Authentication flow

1. The frontend receives a Google Identity Services ID token using the public web client ID.
2. The frontend sends the token to `POST /api/v1/auth/google`.
3. The backend verifies the token signature, audience, issuer, subject, and verified-email claim with Google.
4. The backend creates or loads the user, defaulting first-time accounts to `STUDENT`.
5. The backend creates a database-backed session and sets a signed application JWT in an `HttpOnly`, `SameSite=Lax` cookie.
6. Protected requests verify the JWT and load the session/user from PostgreSQL. Role checks use the database user, not client input.
7. Logout deletes the session and clears the cookie.

The browser stores no application JWT in local or session storage. The Google client ID is public configuration; no Google client secret is needed for this ID-token sign-in flow. The same client ID must be set as `VITE_GOOGLE_CLIENT_ID` in the frontend and `GOOGLE_CLIENT_ID` in the backend.

Teacher accounts are promoted by a trusted backend operator. Public users cannot choose the teacher role during Google sign-in.

## Database

Prisma models and migrations are stored in `backend/prisma/`. Apply committed migrations with `npm run db:deploy` from `backend/`. The initial migration only creates identity, session, and classroom tables.

For a Render PostgreSQL external URL, use the Render-provided URL with `sslmode=require`. Keep all database URLs and signing secrets in local/backend environment configuration, never frontend variables or source control.
