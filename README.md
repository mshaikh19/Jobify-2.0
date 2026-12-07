# Jobify 2.0 — AI-Augmented Executive Recruitment Platform

Jobify 2.0 is a full-stack recruitment workspace built with **React 19**, **FastAPI**, and **MongoDB**. Its core unit of work is a **structured requisition**: a recruiter defines the role, must-have and nice-to-have skills, screening questions, configurable interview stages, hiring team, compensation, location, and application deadline once. Those same structured fields power candidate search, semantic talent matching, application screening, and collaborative ATS pipelines.

---

## Live Demo

| Surface | URL |
| --- | --- |
| Web App (Vercel) | https://jobify-2-0.vercel.app |
| API Health (Render) | https://jobify-2-0.onrender.com/health |
| Interactive API Docs (Swagger) | https://jobify-2-0.onrender.com/docs |

---

## Architecture Overview

```mermaid
flowchart LR
    UI["React 19 + Vite + TailwindCSS v4"] -->|REST / JWT| API["FastAPI (/api/v1)"]
    UI -->|Realtime WebSockets| WS["Socket.IO (/socket.io)"]
    API --> Auth["Auth & Google OAuth"]
    API --> Jobs["Structured Requisitions & Lifecycle"]
    API --> Match["Semantic Matching (FastEmbed + Lexical Fallback)"]
    API --> Pipeline["Configurable ATS, Scorecards & Audit Trail"]
    API --> Verify["Portfolio Evidence & Isolated Micro-Tasks"]
    API --> Msg["Messaging, Rate Limits & Notifications"]
    Auth & Jobs & Match & Pipeline & Verify & Msg --> DB[("MongoDB / Motor")]
```

---

## Core Capabilities

### 1. Authentication, Profiles & Role-Scoped Visibility
- Email/password JWT authentication plus **Google Identity Services** sign-in (`POST /api/v1/auth/google`) verified against Google's JWKS.
- Role-based access control (`job_seeker`, `employer`, `admin`) enforced in every API endpoint.
- Separate candidate and recruiter projections ensure candidates never see private `recruiter_notes`, internal history notes, or reviewer deliberations.

### 2. Structured Job Requisitions & Lifecycle
- Requisitions carry `must_have_skills`, `nice_to_have_skills`, `seniority`, `work_arrangement`, `min_experience_years`, `max_experience_years`, `screening_questions`, `interview_stages`, `hiring_team`, and `application_deadline`.
- Validated lifecycle transitions (`draft → published → paused → closed`) with status history.
- Built-in and employer-saved requisition templates plus one-click draft cloning.

### 3. Semantic Talent Matching & Decision Support
- **Bidirectional matching:** candidate-to-job recommendations (`GET /api/v1/talent/recommended-jobs`) and opt-in recruiter-to-candidate ranking (`GET /api/v1/talent/match/{job_id}`).
- **Local embeddings + monitored fallback:** uses `BAAI/bge-small-en-v1.5` via FastEmbed with SHA-256 source-text fingerprinting, model-version cache invalidation, optional MongoDB `$vectorSearch` indexing, and automatic deterministic lexical fallback when embeddings are unavailable.
- **Explainability & fairness:** surfaces matched skills, transferable skills, source-linked profile evidence, and uncertainty notes. Protected attributes are excluded from ranking text (0.0 subgroup disparity verified in tests), and scores are explicitly presented as human decision support.
- **Observability & feedback:** `GET /api/v1/talent/health` exposes latency, model load, cache hit rate, and error metrics; `POST /api/v1/talent/feedback` records relevance feedback.

### 4. Hiring Team Collaboration & Configurable ATS Pipeline
- **Configurable stages:** per-requisition pipeline stages (`GET/PUT /api/v1/pipeline/jobs/{job_id}/stages`) with ordering, terminal states, and SLA hours.
- **Team & reviewer assignments:** assign `recruiter`, `hiring_manager`, and `interviewer` roles per requisition.
- **Independent scorecards & append-only notes:** multiple reviewers submit structured competency ratings and written evidence without overwriting each other; notes distinguish `internal` team deliberations from `candidate_visible` feedback.
- **Concurrency-safe transitions & audit trail:** optimistic locking (`expected_version` returning `409 Conflict` on stale updates), append-only `pipeline_audit_events`, task/interview-plan tracking, and candidate-safe notifications.

### 5. Verified Skills, Portfolio Evidence & Micro-Tasks
- **Candidate-controlled portfolio links:** SSRF-safe URL validation, GitHub slug extraction, explicit external-access consent, and candidate deletion of outdated evidence.
- **Isolated micro-task challenges:** timed coding/SQL templates with evaluation rubrics, accessibility accommodations, and explicit candidate disclosure consent. Submitted code is **never executed on the API host** (`host_execution: false`, `network_isolated: true`).
- **Signal separation:** verified skill evidence is stored separately from semantic match scores with an explicit disclosure.

### 6. Realtime Messaging & Workflow Notifications
- Socket.IO + REST messaging with strict participant authorization, sliding-window rate limiting (`429 Too Many Requests`), abuse reporting (`POST /api/v1/messages/report`), and persisted unread counts (`GET /api/v1/messages/unread-count`).
- In-app notifications and per-user notification preferences (`GET/PUT /api/v1/notifications/preferences`).

---

## Tech Stack

- **Frontend:** React 19, Vite, TailwindCSS v4, Axios, Socket.IO Client
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Motor (async MongoDB), Pydantic v2, PyJWT, FastEmbed
- **Database:** MongoDB Atlas or local MongoDB

---

## Quick Start (Local Development)

Run from the repository root:

```bash
pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload
npm --prefix frontend install
npm --prefix frontend run dev
```

Create `backend/.env`:

```env
MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=jobify
SECRET_KEY=replace-with-a-random-secret-at-least-32-characters-long
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
ENVIRONMENT=development
GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
FRONTEND_URL=http://localhost:5173
```

> **Note:** In production (`ENVIRONMENT=production`), `SECRET_KEY` must be set to a secure non-default value. Google sign-in is optional (`GOOGLE_CLIENT_ID` empty disables it).

- **Web App:** `http://localhost:5173`
- **API:** `http://127.0.0.1:8000`
- **Swagger UI:** `http://127.0.0.1:8000/docs`

---

## Verification & Testing

```bash
# Backend unit & integration test suite
cd backend
python -m pytest -q

# Frontend production build & lint
cd ..
npm --prefix frontend run build
npm --prefix frontend run lint
```

---

## Key API Routes (`/api/v1`)

| Domain | Method & Route | Purpose |
| --- | --- | --- |
| **Auth** | `POST /auth/register`, `POST /auth/json-login`, `POST /auth/google` | Account registration, JWT login, Google OAuth |
| **Jobs** | `GET /jobs`, `POST /jobs`, `PATCH /jobs/{id}/status`, `POST /jobs/{id}/duplicate` | Search, create, lifecycle transitions, clone |
| **Templates** | `GET /jobs/templates`, `POST /jobs/templates`, `POST /jobs/templates/{id}/create` | Reusable requisition templates |
| **Applications** | `POST /applications`, `GET /applications/my`, `DELETE /applications/{id}` | Apply with screening answers, view, withdraw (retained 365d) |
| **Talent Matching** | `GET /talent/match/{job_id}`, `GET /talent/recommended-jobs`, `POST /talent/feedback`, `GET /talent/health` | Semantic matching, feedback, observability |
| **Pipeline** | `GET/PUT /pipeline/jobs/{id}/stages`, `POST /pipeline/applications/{id}/transition` | Configurable stages, concurrency-safe moves |
| **Collaboration** | `POST /pipeline/applications/{id}/scorecards`, `POST /pipeline/applications/{id}/notes`, `POST /pipeline/applications/{id}/tasks` | Scorecards, internal/public notes, tasks, history |
| **Verification** | `POST /verification/portfolio`, `GET /verification/challenges`, `POST /verification/challenges/submit`, `GET /verification/candidates/{id}/evidence` | Portfolio links & isolated micro-tasks |
| **Messaging** | `GET/POST /messages/conversations`, `GET /messages/unread-count`, `POST /messages/report` | Participant-checked messaging & abuse reports |
| **Notifications** | `GET /notifications`, `POST /notifications/read-all`, `GET/PUT /notifications/preferences` | In-app feed & preferences |

---

## SOLID Principles in Jobify 2.0

| Principle | One-line summary | Where used in our app | File |
| --- | --- | --- | --- |
| **S — Single Responsibility** | One class/module, one reason to change | Pure matching/scoring logic is separated from HTTP routing and MongoDB persistence | `backend/app/services/talent_matching.py` |
| **O — Open/Closed** | Open for extension, closed for modification | Append-only `Scorecard`, `ApplicationNote`, `PipelineTask`, and `AuditEvent` records extend collaboration without mutating core application fields | `backend/app/api/v1/pipeline.py` |
| **L — Liskov Substitution** | A subclass must be usable as its base class | `TalentMatchResponse` extends `TalentCandidateResponse` and `JobMatchResponse` extends `JobResponse` without breaking base response contracts | `backend/app/schemas/user.py`, `backend/app/schemas/job.py` |
| **I — Interface Segregation** | Many small interfaces beat one large one | Role-scoped projections (`ApplicationResponse` for Candidates vs. `RecruiterApplicationResponse` for Recruiters) expose only what each role needs | `backend/app/schemas/application.py`, `backend/app/services/application_workflow.py` |
| **D — Dependency Inversion** | Both sides depend on an abstraction | `SemanticTalentMatchingService` accepts an injectable `embedder` callable and `evaluate_in_sandbox` abstracts code execution behind `JOBIFY_SANDBOX_URL` | `backend/app/services/talent_matching.py`, `backend/app/services/sandbox_runner.py` |

### Cohesion & Coupling Principles

| Principle | One-line summary | Where used in our app | File |
| --- | --- | --- | --- |
| **High Cohesion** | Related responsibilities live together in one focused module | Domain logic is grouped by responsibility: matching/scoring, IR evaluation, sandbox boundary, and application workflow projections each live in their own focused service | `backend/app/services/talent_matching.py`, `backend/app/services/matching_eval.py`, `backend/app/services/sandbox_runner.py`, `backend/app/services/application_workflow.py` |
| **Low Coupling** | Modules interact through narrow contracts without depending on internals | Pure services have zero FastAPI or Motor/MongoDB imports; frontend pages talk to the backend only through a single Axios API layer (`api.js`) and shared search contract (`jobSearch.js`) | `frontend/src/services/api.js`, `frontend/src/utils/jobSearch.js`, `backend/app/core/database.py` |

---

## Repository Layout

```text
Jobify/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Auth, jobs, applications, talent, pipeline, verification, messages, notifications
│   │   ├── core/            # Config, database indexes, security, Google OAuth
│   │   ├── schemas/         # Pydantic contracts
│   │   ├── services/        # Matching, evaluation, sandbox runner, templates, workflow, screening
│   │   └── sockets/         # Socket.IO server
│   └── tests/               # Automated unit & workflow test suites
├── frontend/
│   └── src/
│       ├── components/      # Shared modals, navbar, selects, toasts
│       ├── pages/           # Public, candidate, employer, and messaging screens
│       ├── services/        # Axios API client
│       └── utils/           # Search contracts & helpers
├── render.yaml              # Render deployment blueprint
├── DESIGN.md                # Architecture & product guardrails
├── TESTING.md               # Test traceability
└── UBIQUITOUS_LANGUAGE.md   # Domain glossary
```
