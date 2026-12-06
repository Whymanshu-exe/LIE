# API Specification

## Response format

Successful responses:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

Error responses:

```json
{
  "success": false,
  "message": "Something went wrong",
  "error": {
    "code": "ERROR_CODE"
  }
}
```

Every response includes an `X-Request-ID` header.

## Health

### GET /api/v1/health

Authentication: None.

Success:

- `200` when the API and PostgreSQL are available.
- `503` with `DATABASE_NOT_CONFIGURED` or `DATABASE_UNAVAILABLE` when PostgreSQL is unavailable.

The existing `/api/health` route remains temporarily available for frontend compatibility.

## Authentication

Authentication uses a server-set, `HttpOnly`, `SameSite=Lax` session cookie. The browser does not receive or store the application JWT. Mutating browser requests with an `Origin` header must match the configured frontend origin.

### POST /api/v1/auth/google

Authentication: None. Rate limited.

Request:

```json
{
  "credential": "<Google Identity Services ID token>"
}
```

Success: `200`, sets the HTTP-only session cookie and returns:

```json
{
  "success": true,
  "message": "Signed in with Google.",
  "data": {
    "user": {
      "id": "<uuid>",
      "email": "student@example.com",
      "name": "Student Example",
      "avatarUrl": null,
      "role": "STUDENT"
    }
  }
}
```

Only verified Google email claims are accepted. First-time accounts receive the `STUDENT` role. A matching email is not silently linked to a different Google identity.

Errors: `400 VALIDATION_ERROR`, `401 INVALID_GOOGLE_CREDENTIAL` or `UNVERIFIED_GOOGLE_ACCOUNT`, `409 ACCOUNT_LINK_REQUIRED`, `429 RATE_LIMIT_EXCEEDED`, `503 GOOGLE_AUTH_NOT_CONFIGURED`.

### GET /api/v1/auth/me

Authentication: Valid session cookie or application Bearer token.

Success: `200` with the current database user. Errors: `401 UNAUTHORIZED` or `INVALID_SESSION`.

### POST /api/v1/auth/logout

Authentication: Valid session cookie or application Bearer token.

Success: `200`; revokes the database session and clears the cookie. Errors: `401 UNAUTHORIZED` or `INVALID_SESSION`.

### GET /api/v1/users/me

Authentication: Valid session cookie. Returns the current user profile.

### PATCH /api/v1/users/me

Authentication: Valid session cookie. Request body: `{ "name": "New display name" }`. Only the display name is editable; email and role cannot be changed by the user.

## Classrooms

All classroom endpoints require authentication. A teacher can only manage classrooms they own. Students can only view classrooms they belong to. Teacher access is never granted by client-supplied role values.

| Method | Endpoint | Role and behavior |
| --- | --- | --- |
| `POST` | `/api/v1/classrooms` | Teacher; create `{ "name": "...", "description": "..." }`. Returns `201`. |
| `GET` | `/api/v1/classrooms` | Any signed-in user; returns only owned or joined classrooms. |
| `GET` | `/api/v1/classrooms/:classroomId` | Owner teacher or enrolled student. |
| `PATCH` | `/api/v1/classrooms/:classroomId` | Owner teacher; partial name/description update. |
| `DELETE` | `/api/v1/classrooms/:classroomId` | Owner teacher; deletes the classroom and memberships. |
| `POST` | `/api/v1/classrooms/:classroomId/students` | Owner teacher; enroll an existing student with `{ "email": "..." }`. |
| `GET` | `/api/v1/classrooms/:classroomId/students` | Owner teacher; list enrolled students. |
| `DELETE` | `/api/v1/classrooms/:classroomId/students/:studentId` | Owner teacher; remove a student. |

Common errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 CLASSROOM_NOT_FOUND`/`STUDENT_NOT_FOUND`, `409 STUDENT_ALREADY_ENROLLED`/`USER_NOT_A_STUDENT`.

Teacher roles are provisioned by a trusted operator with `npm run teacher:promote -- <verified-google-email>` from the backend directory.
