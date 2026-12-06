# Database Schema

Phase 2 uses PostgreSQL through Prisma. The initial migration is additive and creates only the tables below; it does not reset or drop existing data.

## Identity and sessions

- `users`: UUID primary key, unique Google subject and email, name, optional avatar URL, role (`STUDENT` by default), and timestamps.
- `auth_sessions`: UUID session identifier, user foreign key, creation time, and expiration time. Deleting a session invalidates its signed JWT immediately.

## Classrooms

- `classrooms`: UUID primary key, teacher owner foreign key, name, optional description, and timestamps. Owner deletion is restricted while classrooms exist.
- `classroom_members`: composite primary key `(classroom_id, student_id)`, join timestamp, and cascading foreign keys.

Indexes cover unique Google subjects/emails, session lookup/expiry, classroom ownership, and student membership lookup.

The complete Prisma model is in `backend/prisma/schema.prisma`. Use Prisma migrations for all schema changes. Never use `migrate reset` against a shared or production database.
