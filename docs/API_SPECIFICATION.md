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
      "role": "STUDENT",
      "isAdmin": false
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
| `GET` | `/api/v1/classrooms/materials` | Any signed-in user; returns materials for owned classrooms or classrooms the student joined. |
| `GET` | `/api/v1/classrooms/:classroomId` | Owner teacher or enrolled student. |
| `GET` | `/api/v1/classrooms/:classroomId/leaderboard` | Owner teacher or enrolled student; ranks classroom members by average score on published quizzes. |
| `GET` | `/api/v1/classrooms/:classroomId/performance` | Owner teacher; returns per-student and per-quiz attempt, average-score, participation, and latest-activity summaries. |
| `PATCH` | `/api/v1/classrooms/:classroomId` | Owner teacher; partial name/description update. |
| `DELETE` | `/api/v1/classrooms/:classroomId` | Owner teacher; deletes the classroom and memberships. |
| `POST` | `/api/v1/classrooms/:classroomId/students` | Owner teacher; enroll an existing student with `{ "email": "..." }`. |
| `GET` | `/api/v1/classrooms/:classroomId/students` | Owner teacher; list enrolled students. |
| `DELETE` | `/api/v1/classrooms/:classroomId/students/:studentId` | Owner teacher; remove a student. |
| `POST` | `/api/v1/classrooms/:classroomId/materials` | Owner teacher; share `{ "title": "...", "description": "...", "url": "https://..." }` with the classroom. Only HTTP(S) links are accepted. Returns `201`. |

Common errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 CLASSROOM_NOT_FOUND`/`STUDENT_NOT_FOUND`, `409 STUDENT_ALREADY_ENROLLED`/`USER_NOT_A_STUDENT`.

Teacher roles are provisioned by a trusted operator with `npm run teacher:promote -- <verified-google-email>` from the backend directory.

## Teacher access requests

Teacher access is requested by an authenticated student and granted only after the configured administrator approves it. The administrator email allowlist is configured with `ADMIN_EMAILS`; the allowlisted Google email must be verified.

| Method | Endpoint | Role and behavior |
| --- | --- | --- |
| `GET` | `/api/v1/teacher-access/me` | Signed-in student; returns their request, or `null`. |
| `POST` | `/api/v1/teacher-access/requests` | Student; submit `{ "message": "..." }`. Rejected requests may be resubmitted. |
| `GET` | `/api/v1/teacher-access/requests?status=PENDING` | Configured administrator; list requests. |
| `PATCH` | `/api/v1/teacher-access/requests/:requestId` | Configured administrator; approve with `{ "decision": "APPROVED" }` or reject. |

Approval updates the user's database role to `TEACHER` and resolves the request in one transaction. Other users receive `403 ADMIN_REQUIRED` for admin endpoints.

## Learning and assessments

All learning endpoints require a session. Teacher endpoints are scoped to that teacher's subjects, classrooms, and quizzes. Student quiz reads and attempts are scoped to classrooms where the student is enrolled. Correct answers and explanations are not returned before submission.

| Method | Endpoint | Role and behavior |
| --- | --- | --- |
| `GET` | `/api/v1/education/summary` | Returns role-appropriate, database-backed dashboard metrics. |
| `GET` / `POST` | `/api/v1/education/subjects` | Teacher; list or create a subject. |
| `POST` | `/api/v1/education/subjects/:subjectId/topics` | Teacher; create a topic in an owned subject. |
| `GET` | `/api/v1/education/quizzes` | Teacher's quizzes or published quizzes assigned to the student's classrooms. |
| `POST` | `/api/v1/education/quizzes` | Teacher; publish an MCQ quiz to an owned classroom and topic. |
| `GET` | `/api/v1/education/quizzes/:quizId` | Owner teacher or enrolled student; students receive choices without answer keys. |
| `POST` | `/api/v1/education/quizzes/:quizId/attempts` | Enrolled student; submit every answer and confidence level. Returns score and feedback. |
| `GET` | `/api/v1/education/attempts` | Student's own history or attempts on quizzes owned by the teacher. |

Students must have an account before a teacher can enroll them by email in a classroom.
