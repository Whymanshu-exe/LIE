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

The complete Prisma model is in `backend/prisma/schema.prisma`. Use Prisma migrations for all schema changes. Never use `migrate reset` against a shared or production database.
