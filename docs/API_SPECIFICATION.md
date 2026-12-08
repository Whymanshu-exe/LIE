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
| `POST` | `/api/v1/education/quizzes` | Teacher; publish an MCQ quiz to an owned classroom and topic. Each question may include `topicIds` to map it to additional owned topics; the quiz topic is always mapped. |
| `GET` | `/api/v1/education/quizzes/:quizId` | Owner teacher or enrolled student; students receive choices without answer keys. |
| `POST` | `/api/v1/education/quizzes/:quizId/attempts` | Enrolled student; submit every answer and confidence level. Returns score and feedback. |
| `GET` | `/api/v1/education/attempts` | Student's own history or attempts on quizzes owned by the teacher. |

Students must have an account before a teacher can enroll them by email in a classroom.

## APEX Phase 1 — Knowledge graph and topic mastery

All APEX routes require authentication. Student routes derive the student ID from the session. Teacher prerequisite routes are limited to topics owned by the authenticated teacher.

| Method | Endpoint | Role and behavior |
| --- | --- | --- |
| `GET` | `/api/v1/apex/student/knowledge-graph` | Student; returns topics from currently assigned quizzes and the student's historical topic evidence, plus their prerequisite ancestors. |
| `GET` | `/api/v1/apex/student/mastery` | Student; returns per-topic evidence counts, observed accuracy, estimated mastery, trend, evidence strength, and prerequisite gaps. |
| `GET` | `/api/v1/apex/topics/:topicId/prerequisites` | Teacher; list prerequisites for an owned topic. |
| `POST` | `/api/v1/apex/topics/:topicId/prerequisites` | Teacher; add `{ "prerequisiteTopicId": "<uuid>" }`; topics must be teacher-owned and the edge must not create a cycle. |
| `DELETE` | `/api/v1/apex/topics/:topicId/prerequisites/:prerequisiteTopicId` | Teacher; remove an owned prerequisite edge. |

Mastery is deterministic and attempt-history based. Accuracy is calculated from stored question responses; a mastery score is withheld until at least two separate attempts exist for that topic. Evidence strength is `INSUFFICIENT` for one attempt, `LIMITED` for two to four, and `REPEATED` for five or more. Trend is reported only after four attempts and compares the latest two attempt accuracies with the preceding two. The initial mastery bands are `NEEDS_REVIEW` below 60%, `DEVELOPING` from 60% through 79%, and `STRONG` at 80% or higher; these are transparent product thresholds, not validated educational measurements. Insufficient prerequisite evidence is reported separately from observed low mastery.

Mastery response data is returned in the standard API envelope:

```json
{
  "success": true,
  "message": "Topic mastery retrieved.",
  "data": {
    "topics": [
      {
        "id": "<topic-uuid>",
        "name": "<topic-name>",
        "attemptCount": 0,
        "responseCount": 0,
        "correctCount": 0,
        "observedAccuracy": null,
        "masteryScore": null,
        "masteryLevel": "INSUFFICIENT_EVIDENCE",
        "evidenceStrength": "NONE",
        "trend": { "direction": "INSUFFICIENT_DATA", "delta": null }
      }
    ],
    "prerequisiteGaps": []
  }
}
```

## APEX Dynamic Learning Deck

The learning-deck UI is available under **Learning decks** in the student sidebar. Teachers can upload classroom source material from the teacher workspace. All endpoints require an authenticated session; student identity is derived from that session.

| Method | Endpoint | Role and behavior |
| --- | --- | --- |
| `POST` | `/api/v1/apex/materials` | Teacher or student; multipart upload with `title` and `file`. Teachers must include an owned `classroomId`; student uploads remain private. Returns material ingestion status; indexing is queued. |
| `GET` | `/api/v1/apex/materials?limit=20&cursor=<uuid>` | Teacher; list own uploads. Student; list private uploads and enrolled-classroom materials. Returns `materials` and `nextCursor`; file bytes and embeddings are never returned. |
| `DELETE` | `/api/v1/apex/materials/:materialId` | Uploader; delete an uploaded source. Existing generated decks are retained and detached from the deleted source. |
| `POST` | `/api/v1/apex/student/decks/generate` | Student; accepts `{ "materialId": "<uuid>" }`. Returns HTTP 202 and a job when generation is queued, or HTTP 200 with a per-student cached deck. A deck can be requested while source indexing is in progress. |
| `GET` | `/api/v1/apex/student/decks/jobs/:jobId` | Student; get only their job's status, progress, and completed deck. |
| `GET` | `/api/v1/apex/student/decks?limit=20&cursor=<uuid>` | Student; paginated saved deck metadata with `nextCursor`. |
| `GET` | `/api/v1/apex/student/decks/:deckId` | Student; retrieve a saved deck's slides, only when it belongs to that student. |

Uploads accept PDF files up to 5 MB and UTF-8 TXT/Markdown files up to 100 KB. The multipart file field is `file`. Existing URL-only classroom resources are not fetched. Teacher sources are limited to classrooms they own; students can use those sources only while enrolled. Student uploads are private. Uploaded content is stored in PostgreSQL; an asynchronous worker extracts and chunks the document, then sends chunk batches to Gemini's embedding endpoint. The API does not fetch arbitrary external URLs.

When established weak topics exist, decks focus on topics with at least two recorded attempts and mastery below 80%; a single attempt is not treated as conclusive. Generation selects the three lowest scores, with stable alphabetical ordering for ties. When no such topics exist, the button generates a source-based lesson and does not claim the student is weak in any topic. If indexing is ready, the worker embeds the retrieval query and uses pgvector cosine similarity; if indexing is still running, it extracts the uploaded source and ranks chunks locally by topic terms. Both paths send no more than eight relevant chunks to Gemini, never the entire uploaded document. Indexing and deck generation remain separate background jobs. Gemini output is validated before it is saved and must contain exactly six slides, in this order: concept explanation, real-world analogy, worked example, common misconception, practice question, and summary. Content uses an answer-first style and short word budgets: 35 words for concepts, 25 for analogies, 40 for examples, 30 for misconceptions, 20 for practice questions, 10 for answers, 20 for answer explanations, and 20 for summaries. Generation is capped at 1,200 output tokens. The practice answer and explanation are stored with the slide and shown behind a reveal control.

Configure `GEMINI_API_KEY`, `REDIS_URL`, and a PostgreSQL database with pgvector. Run the API and `npm run worker` as separate processes. Gemini calls have a configured timeout; background jobs use at most three exponential-backoff attempts. Generation is limited to five requests per configured rate-limit window per student; uploads are limited to ten requests per window per user, using Redis-backed rate limits when configured. Identical request fingerprints reuse saved results; Redis cache keys include the student ID, and database uniqueness also scopes cached decks to that student. AI task type, model, status, latency, token usage when provided by Gemini, and safe error codes are recorded without prompts or source text.

The additive migration `20261207221000_apex_dynamic_learning_decks` creates material, deck, and deck-topic tables. Migration `20261208100500_apex_performance_scalability` enables pgvector and creates indexed chunks, async job state, private cache fingerprints, and AI usage records. Apply migrations to a database with pgvector installed using `npm run db:deploy` before using these endpoints.
