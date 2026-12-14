# LIE Backend

## Requirements

- Node.js 20+
- PostgreSQL with the `pgvector` extension
- Redis

## Setup

```bash
npm install
cp .env.example .env
docker compose -f ../infra/docker-compose.yml up -d redis
npm run dev
```

Update `.env` with a valid PostgreSQL URL and a JWT secret of at least 32 characters.
For a Render external PostgreSQL URL, include `sslmode=require`.

Set `GOOGLE_CLIENT_ID` in `backend/.env` and the matching public
`VITE_GOOGLE_CLIENT_ID` in `frontend/.env`. Create a Google OAuth web client
with `http://localhost:5173` as an authorized JavaScript origin. This sign-in
flow verifies Google ID tokens on the backend and does not require a Google
client secret.

Set `GROK_API_KEY` in the backend environment to enable APEX learning-deck
generation. `GROK_MODEL` defaults to `grok-4.7`, and `GROK_TIMEOUT_MS` defaults
to 45000. Document ingestion and passage retrieval are deterministic and do not
make embedding API calls. Set `REDIS_URL` for background jobs, distributed
APEX rate limits, and private deck caching.

Run the API and worker in separate terminals/processes:

```bash
npm run dev
npm run worker:dev
```

Uploads are extracted and chunked by the worker. Students can request a deck as
soon as upload finishes: the worker retrieves a small set of relevant locally
ranked chunks when indexing is ready, or extracts and ranks source chunks while
indexing continues. The request returns a job ID immediately; Grok generation
stays in the worker. Redis caches are scoped by student ID;
PostgreSQL remains the source of truth. Grok calls have a configured timeout and
bounded queue retries. API dashboards do not call Grok.

`ADMIN_EMAILS` is a comma-separated allowlist of verified Google account emails
that can approve teacher access requests. The configured LIE administrator
defaults to `mishrahimanshu7372@gmail.com`; set the same value in the deployed
backend environment.

Generate Prisma Client and apply any pending additive migrations:

```bash
npm run db:generate
npm run db:deploy
```

The APEX Phase 1 migration adds topic prerequisite edges, question-to-topic mappings, and per-attempt topic evidence. It backfills mappings from each question's existing quiz topic and evidence from saved quiz answers. The dynamic learning-deck migration adds uploaded material and generated-deck storage. The performance migration enables pgvector and adds background job, document chunk, cache-key, and AI usage tables. Review pending migrations and confirm the target database supports pgvector before running `npm run db:deploy`; never use `migrate reset` on a shared database.
The mastery-summary migration backfills lifetime topic aggregates and the latest four attempt accuracies, then quiz submissions maintain those summaries in the same transaction as attempt evidence. Dashboard mastery reads the summaries instead of scanning all historical attempts.

New Google accounts default to students. A trusted operator can promote an
existing verified account to teacher:

```bash
npm run teacher:promote -- teacher@example.com
```

## Commands

- `npm run dev` - start with nodemon.
- `npm start` - start the API.
- `npm run worker` - start the APEX Redis/BullMQ worker.
- `npm test` - run the test suite.
- `npm run lint` - syntax-check source files.
- `npm run db:migrate` - create/apply a local development migration.
- `npm run db:deploy` - apply committed migrations.

## Health

```text
GET /api/v1/health
```

....
