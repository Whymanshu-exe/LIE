# LIE — Agent Guide

## Project

LIE (Learning Intelligence Engine) is a three-person, seven-day hackathon project from GFG RBU: an AI-powered learning intelligence platform. Its purpose is to understand what students know, misunderstand, feel confident about, and retain—not just report exam scores.

Prioritize a working, demonstrable MVP over complexity. Keep confidence-aware assessment, misconception detection, retention tracking, personalized revision recommendations, and the AI Learning Detective central to product decisions.

## Technology

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Recharts, Lucide React.
- **Backend:** Node.js 20+, Express 5, CommonJS, REST APIs, Zod request validation, cookie-backed signed JWT sessions.
- **Database:** PostgreSQL accessed through Prisma 7 and `@prisma/adapter-pg`; schema and versioned migrations live in `backend/prisma/`.
- **Authentication:** Google ID-token verification on the backend, followed by database-backed sessions and role checks. Do not assume password login is implemented.
- **AI:** The xAI REST API powers APEX dynamic learning-deck generation. Keep `GROK_API_KEY` server-side; document chunking and retrieval are deterministic and use no external embedding API.
- **Background work:** APEX uses BullMQ with Redis and PostgreSQL for document ingestion, passage retrieval, and deck generation. Run the API and `npm run worker` as separate processes.
- **Deployment:** `infra/docker-compose.yml` provides a local Redis service. Provision PostgreSQL with pgvector and Redis in the chosen deployment environment.

Use the existing stack and patterns where present. Avoid unnecessary dependencies, microservices, Kubernetes, and hardcoded secrets.

## Product goals

### Authentication and roles

- Preserve the current Google sign-in and database-backed session flow.
- Protect frontend routes and backend APIs.
- Never trust a role or student ID supplied by a client; derive identity from the authenticated session.

### Assessment and learning intelligence

- Teachers can organize subjects/topics, create quizzes and MCQs, set difficulty, mark correct options, and attach misconception tags to incorrect options.
- Students can attempt quizzes, submit confidence (high/medium/low), see explanations/results, and revisit prior attempts.
- Preserve answer-level history, selected options, confidence, and timestamps; do not retain only final scores.
- Interpret confidence together with correctness as an indicator, not proof of knowledge. Repeated high-confidence errors can indicate a possible misconception; low-confidence answers can indicate uncertainty.
- Detect misconceptions using structured answer data and deterministic aggregation, not solely an LLM.
- Track topic mastery and historical performance over time. Do not claim scientifically precise forgetting curves from sparse data.
- Recommend revision topics, relevant prerequisites, practice, and learning resources based on performance and topic dependencies.
- Student and teacher dashboards should provide role-appropriate learning analytics, including mastery, quiz history, confidence versus accuracy, misconceptions, retention, class/topic trends, and students needing attention.
- The AI Learning Detective should receive relevant student analytics as context, provide learning-focused responses, and keep provider credentials on the server. AI question generation is a secondary enhancement.

## Architecture and conventions

Use a modular monolith. Keep HTTP handling, business logic, and persistence separate; validate incoming data with Zod, use Prisma for database access, and handle errors centrally.

Recommended backend layout:

```text
backend/
  src/
    config/
    middlewares/
    modules/
      auth/ classrooms/ education/ health/ teacher-access/ users/
      apex/
    utils/
    app.js
    server.js
  prisma/
    schema.prisma
    migrations/
```

Existing modules separate routes, controllers, and services; follow that pattern. Keep deterministic intelligence calculations in independently testable engine functions and keep provider calls out of controllers and ordinary dashboard requests.

Recommended frontend layout:

```text
frontend/src/
  assets/
  components/{ui,layout,charts}/
  features/{auth,student,teacher,quizzes,analytics,recommendations,ai-assistant}/
  hooks/
  lib/
  services/
  App.jsx
  main.jsx
  index.css
```

Use protected routes and distinct student/teacher layouts. Keep API calls in service files, reusable UI in shared components, and business-specific UI in feature folders. Provide loading, empty, and error states; visible controls should work. Make it responsive, polished, and analytics-focused, using a light/white and green visual palette.

Use `/api` REST endpoints and consistent JSON responses. Validate all request data, enforce authorization on protected routes, and keep frontend/backend API contracts aligned.

## Delivery priorities

1. **P0:** Authentication and roles; subjects/topics; quiz creation and attempts; confidence collection; answer history; basic student and teacher dashboards.
2. **P1:** Topic mastery; confidence/accuracy analytics; misconception detection; retention indicators; personalized recommendations.
3. **P2:** AI-powered assistant and question generation; dependency visualization; downloadable reports.

Do not sacrifice the essential assessment flow for advanced AI features. Use clearly labeled demo data if live data is not available.

## Team workflow

There are three developers: backend/database/learning engine/deployment; student frontend/quiz/analytics/AI interface; teacher frontend/auth UI/teacher analytics/quiz creation. Coordinate before changing another developer's owned files.

Use feature branches and pull requests into `develop`; keep `main` stable. Suggested branches include `feature/auth`, `feature/quiz-system`, `feature/learning-engine`, `feature/student-dashboard`, `feature/teacher-dashboard`, and `feature/ai-assistant`.

## Working rules

Before changing code, inspect the relevant files, dependencies, and existing behavior. Make the smallest complete change, preserve working functionality, and follow established conventions. Consider frontend, backend, and database/API implications for new features. Run the smallest relevant tests, build, or lint checks after code changes; do not claim unverified functionality is complete.

Do not store secrets in source control. Use environment variables and provide safe placeholders in `.env.example`. Do not overwrite unrelated work or make unrelated fixes. Add comments only to clarify non-obvious logic.

## Current repository state

The repository has working frontend and backend applications. The backend includes Google authentication, student profiles, teacher access requests, classrooms and classroom materials, teacher-owned subjects/topics, MCQ quizzes and attempts, classroom leaderboard/performance APIs, and APEX topic graph/mastery APIs. APEX dynamic learning decks support classroom-scoped teacher uploads, private student uploads, validated Grok generation, and saved deck retrieval. Tests run with Node's built-in test runner (`npm test` from `backend/`); `npm run lint` syntax-checks backend source.

APEX is being implemented phase by phase. Topic mastery is deterministic and precomputed incrementally with each quiz submission; mastery dashboards read per-student/topic summaries, while per-attempt evidence remains available for history. Uploaded material is indexed asynchronously into text chunks and locally ranked for retrieval. Students can request decks immediately after upload; the worker extracts and ranks bounded source passages, then generates the deck with Grok in the background. Redis stores queues and user-scoped generated deck caches; AI usage telemetry is persisted in PostgreSQL. Adaptive paths, risk detection, general-purpose tutoring, and object storage are not implemented. The APEX migrations must be applied to a PostgreSQL database with pgvector, and Redis plus the separate worker process must be configured before using material indexing or deck generation. Keep this section current when more capabilities are completed...
