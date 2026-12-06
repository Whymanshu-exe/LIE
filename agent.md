# LIE — Agent Guide

## Project

LIE (Learning Intelligence Engine) is a three-person, seven-day hackathon project from GFG RBU: an AI-powered learning intelligence platform. Its purpose is to understand what students know, misunderstand, feel confident about, and retain—not just report exam scores.

Prioritize a working, demonstrable MVP over complexity. Keep confidence-aware assessment, misconception detection, retention tracking, personalized revision recommendations, and the AI Learning Detective central to product decisions.

## Technology

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Recharts, Lucide React.
- **Backend:** Node.js, Express, JavaScript, REST APIs, JWT authentication, bcrypt password hashing.
- **Database:** PostgreSQL, relational schema, parameterized SQL, version-controlled migrations.
- **AI:** Google Gemini API, accessed only from the backend using environment-managed credentials.
- **Deployment:** Docker, Docker Compose, AWS EC2, Nginx.

Use the existing stack and patterns where present. Avoid unnecessary dependencies, microservices, Kubernetes, and hardcoded secrets.

## Product requirements

### Authentication and roles

- Support student and teacher registration/login, password hashing, JWTs, and role-based authorization.
- Protect frontend routes and backend APIs.
- Never trust a role or student ID supplied by an unauthenticated client; derive identity from the authenticated user.

### Assessment and learning intelligence

- Teachers can organize subjects/topics, create quizzes and MCQs, set difficulty, mark correct options, and attach misconception tags to incorrect options.
- Students can attempt quizzes, submit confidence (high/medium/low), see explanations/results, and revisit prior attempts.
- Preserve answer-level history, selected options, confidence, and timestamps; do not retain only final scores.
- Interpret confidence together with correctness as an indicator, not proof of knowledge. Repeated high-confidence errors can indicate a possible misconception; low-confidence answers can indicate uncertainty.
- Detect misconceptions using structured answer data and deterministic aggregation, not solely an LLM.
- Track topic mastery and historical performance over time. Do not claim scientifically precise forgetting curves from sparse data.
- Recommend revision topics, relevant prerequisites, practice, and learning resources based on performance and topic dependencies.
- Student and teacher dashboards should provide role-appropriate learning analytics, including mastery, quiz history, confidence versus accuracy, misconceptions, retention, class/topic trends, and students needing attention.
- The AI Learning Detective should receive relevant student analytics as context, provide learning-focused responses, and keep Gemini credentials on the server. AI question generation is a secondary enhancement.

## Architecture and conventions

Use a modular monolith. Keep HTTP handling, business logic, and persistence separate; validate incoming data, use parameterized SQL, and handle errors centrally.

Recommended backend layout:

```text
backend/
  src/
    config/
    database/
    middleware/
    modules/
      auth/ users/ subjects/ topics/ quizzes/ attempts/
      analytics/ misconceptions/ retention/ recommendations/ ai/ reports/
    utils/
    app.js
    server.js
  migrations/
```

Each business module should separate routes, controller, service, and repository where appropriate. Avoid putting SQL or complex business rules in controllers.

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
3. **P2:** Gemini-powered assistant and question generation; dependency visualization; downloadable reports.

Do not sacrifice the essential assessment flow for advanced AI features. Use clearly labeled demo data if live data is not available.

## Team workflow

There are three developers: backend/database/learning engine/deployment; student frontend/quiz/analytics/AI interface; teacher frontend/auth UI/teacher analytics/quiz creation. Coordinate before changing another developer's owned files.

Use feature branches and pull requests into `develop`; keep `main` stable. Suggested branches include `feature/auth`, `feature/quiz-system`, `feature/learning-engine`, `feature/student-dashboard`, `feature/teacher-dashboard`, and `feature/ai-assistant`.

## Working rules

Before changing code, inspect the relevant files, dependencies, and existing behavior. Make the smallest complete change, preserve working functionality, and follow established conventions. Consider frontend, backend, and database/API implications for new features. Run the smallest relevant tests, build, or lint checks after code changes; do not claim unverified functionality is complete.

Do not store secrets in source control. Use environment variables and provide safe placeholders in `.env.example`. Do not overwrite unrelated work or make unrelated fixes. Add comments only to clarify non-obvious logic.

## Current repository state

The repository has top-level `backend/`, `frontend/`, `docs/`, and `infra/` directories. Frontend and backend dependency manifests and lockfiles are present, but application source files and runnable app scripts are not yet in place; the existing `test` scripts are placeholders. Treat these directories as an early scaffold, not as evidence that the suggested architecture or features are implemented. Update this note as the repository evolves.
