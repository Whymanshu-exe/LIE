# LIE Backend

## Requirements

- Node.js 20+
- PostgreSQL

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Update `.env` with a valid PostgreSQL URL and a JWT secret of at least 32 characters.
For a Render external PostgreSQL URL, include `sslmode=require`.

Set `GOOGLE_CLIENT_ID` in `backend/.env` and the matching public
`VITE_GOOGLE_CLIENT_ID` in `frontend/.env`. Create a Google OAuth web client
with `http://localhost:5173` as an authorized JavaScript origin. This sign-in
flow verifies Google ID tokens on the backend and does not require a Google
client secret.

`ADMIN_EMAILS` is a comma-separated allowlist of verified Google account emails
that can approve teacher access requests. The configured LIE administrator
defaults to `mishrahimanshu7372@gmail.com`; set the same value in the deployed
backend environment.

Generate Prisma Client and apply any pending additive migrations:

```bash
npm run db:generate
npm run db:deploy
```

New Google accounts default to students. A trusted operator can promote an
existing verified account to teacher:

```bash
npm run teacher:promote -- teacher@example.com
```

## Commands

- `npm run dev` - start with nodemon.
- `npm start` - start the API.
- `npm test` - run the test suite.
- `npm run lint` - syntax-check source files.
- `npm run db:migrate` - create/apply a local development migration.
- `npm run db:deploy` - apply committed migrations.

## Health

```text
GET /api/v1/health
```
