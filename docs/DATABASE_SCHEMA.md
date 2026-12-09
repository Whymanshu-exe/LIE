# Database Schema

Phase 2 and 3 use PostgreSQL through Prisma. Migrations are additive and do not reset or drop existing data.

## Identity and sessions

- `users`: UUID primary key, unique Google subject and email, name, optional avatar URL, role (`STUDENT` by default), and timestamps.
- `auth_sessions`: UUID session identifier, user foreign key, creation time, and expiration time. Deleting a session invalidates its signed JWT immediately.

## Classrooms

- `classrooms`: UUID primary key, teacher owner foreign key, name, optional description, and timestamps. Owner deletion is restricted while classrooms exist.
- `classroom_members`: composite primary key `(classroom_id, student_id)`, join timestamp, and cascading foreign keys.
- `classroom_materials`: classroom-scoped title, optional description, HTTP(S) URL, sharing teacher, and creation time. Materials are removed with their classroom; teacher accounts cannot be deleted while materials reference them.

Indexes cover unique Google subjects/emails, session lookup/expiry, classroom ownership, and student membership lookup.

## Teacher access

- `teacher_access_requests`: one request per user, status (`PENDING`, `APPROVED`, or `REJECTED`), optional explanation, and reviewer/resolution metadata. Approval updates the user's role in the same transaction.
- Administrator access is a configured verified-email allowlist (`ADMIN_EMAILS`), separate from user-editable profile fields and teacher roles.

## Learning and assessment

- `subjects` and `topics`: teacher-owned subjects and their topics, with per-owner/per-subject unique names.
- `quizzes`: a teacher's MCQ assessment, associated with one topic and an owned classroom.
- `quiz_questions`: ordered prompts, choices, correct-option index, and optional explanation. Correct-option data is withheld from student quiz reads.
- `quiz_attempts` and `quiz_answers`: immutable submitted scores, selections, and confidence ratings (`LOW`, `MEDIUM`, `HIGH`), with each attempt retained as history.
- `question_topics`: many-to-many question/topic mapping. Existing questions are backfilled to their quiz's topic; quiz creation can add more owned topic mappings per question.
- `topic_prerequisites`: directed prerequisite edges between teacher-owned topics. The API rejects self-links and cycles.
- `student_topic_attempts`: per-student, per-topic aggregates for each submitted quiz attempt. These are transactionally written with new attempts and backfilled from existing answers; raw answers remain the source of truth.
- `student_topic_mastery_summaries`: incrementally maintained lifetime counts and the latest four per-attempt accuracies for each student/topic pair. The migration backfills existing evidence; future quiz submissions update evidence and summaries atomically.

APEX Phase 1 calculates mastery deterministically from the precomputed summaries rather than aggregating the full attempt history on each dashboard request. Scores require at least two attempts; trend requires four. See `API_SPECIFICATION.md` for the initial score bands and evidence-status rules. These thresholds are transparent product defaults, not claims of scientifically validated mastery.

## APEX dynamic learning decks

- `apex_materials`: uploaded teacher or student source files stored as PostgreSQL `BYTEA`. Teacher files are scoped to a classroom; student files are private. Supported PDFs are capped at 5 MB; UTF-8 text/Markdown files at 100 KB.
- `learning_decks`: validated AI-generated output stored as JSON slides, with student ownership and an optional source-material reference. Deleting a source preserves generated decks and sets their source reference to null.
- `learning_deck_topics`: topics selected from the student's established weak mastery evidence for each deck.

Teacher sources are visible only to members of their classroom; students can access their own private uploads. Only a bounded set of relevant passages is sent to the configured AI service when a student explicitly requests generation. The deck migration is additive and is not applied automatically; review the target database before deploying it.

The complete Prisma model is in `backend/prisma/schema.prisma`. Apply the APEX migrations in order; the performance migration requires PostgreSQL with pgvector. Use Prisma migrations for all schema changes. Never use `migrate reset` against a shared or production database.
