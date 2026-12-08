# Jobify 2.0 — AI-Augmented Executive Recruitment Platform

Jobify 2.0 is a full-stack recruitment workspace built with **React 19**, **FastAPI**, and **MongoDB**. Its core unit of work is a **structured requisition**: a recruiter defines the role, must-have and nice-to-have skills, screening questions, configurable interview stages, hiring team, compensation, location, and application deadline once. Those same structured fields power candidate search, semantic talent matching, application screening, and collaborative ATS pipelines.

---

## Live Demo

| Surface                        | URL                                    |
| ------------------------------ | -------------------------------------- |
| Web App (Vercel)               | https://jobify-2-0.vercel.app          |
| API Health (Render)            | https://jobify-2-0.onrender.com/health |
| Interactive API Docs (Swagger) | https://jobify-2-0.onrender.com/docs   |

### Live Demo Walkthrough: Candidate (Job Seeker) Workflow (Login → Logout)

1. **Sign In / Register:** Open https://jobify-2-0.vercel.app, click **Sign In** (or **Create Account**), select the **Candidate** role, and sign in with email/password or **Continue with Google**.
2. **Complete Profile & Opt Into Discovery:** Open the **Candidate Dashboard**, review/update your skills, headline, and experience, and toggle **Discoverable to Recruiters** on (off by default) so recruiters can find you in semantic talent search.
3. **Add Verified Portfolio Evidence:** On the **Candidate Dashboard**, under **Verified Skills & Portfolio Evidence**, add a GitHub/portfolio URL with explicit metadata-check consent (kept separate from your semantic match score).
4. **Search & Explore Requisitions:** From the **Landing** hero or **Explore Jobs** tab, filter published requisitions by keyword, location, category, seniority, or work arrangement.
5. **View Semantic Recommendations ("For You"):** Click **For You** on **Explore Jobs** to rank active requisitions against your profile—inspect the match score, matched skills, transferable skills, and uncertainty note, and submit **Relevant / Not relevant** feedback.
6. **Apply with Screening Answers:** Click **Apply** on a requisition, attach your resume/cover letter, answer any required or single-choice **Screening Questions**, and submit.
7. **Track Pipeline Stage & Respond to Interviews:** Open **My Applications** to view your current **Pipeline Stage**, **Next Step**, **Shared Feedback** (candidate-safe), and respond to any **Interview** invitations (accept, decline, or send availability slots)—or **Withdraw** (retained for 365 days).
8. **Message & Notifications:** Open **Messages** to chat in real time with recruiters and check the notification feed for stage/interview updates.
9. **Sign Out:** Click **Sign Out** in the top navigation bar to clear your session and return to the landing page.

### Live Demo Walkthrough: Employer (Recruiter) Workflow (Login → Logout)

1. **Sign In / Register:** Open https://jobify-2-0.vercel.app, click **Sign In** (or **Create Account**), select the **Employer** role, and sign in with email/password or **Continue with Google**.
2. **Create a Structured Requisition:** Open **Employer Jobs** → **Post Job** (or start from a **Requisition Template**), fill in title, description, `must_have_skills`, `nice_to_have_skills`, `seniority`, `work_arrangement`, **Screening Questions**, **Interview Stages**, compensation, and application deadline, then publish (`draft → published`).
3. **Search Talent Pool (Semantic Matching):** Open **Talent Pool**, select a published requisition, and filter opted-in candidates by semantic query, location, seniority, and work arrangement—inspect match scores, source-linked evidence, transferable skills, and uncertainty notes, and submit **Relevant / Not relevant** feedback.
4. **Manage ATS Pipeline & Collaborate:** Open **ATS Pipeline** to view candidates across configured stages (with SLA indicators), drag-and-drop candidates between stages (concurrency-safe), and click a card to:
   - Submit an independent **Scorecard** (competency ratings, written evidence, recommendation).
   - Add **Internal** (team-only) or **Candidate Visible** notes.
   - Create/complete **Tasks** and inspect the immutable **Audit History**.
5. **Schedule Interviews & Message Candidates:** Propose or schedule **Interviews** on an application and use **Messages** for real-time candidate communication.
6. **Sign Out:** Click **Sign Out** in the top navigation bar to end the recruiter session.

### Live Demo Walkthrough: Admin Workflow (Login → Logout)

1. **Sign In:** Open https://jobify-2-0.vercel.app (or Swagger UI at https://jobify-2-0.onrender.com/docs) and sign in with an **Admin** account (`role: admin`).
2. **Platform Overview & User Management:** View platform-wide user/requisition counts, inspect or manage user accounts, and verify role-based access boundaries across endpoints.
3. **Retention & Compliance Purge:** Trigger `POST /api/v1/admin/applications/purge-withdrawn` to permanently delete only withdrawn **Application Records** whose 365-day **Retention Window** (`retention_until`) has expired.
4. **Operational Health & Monitoring:** Check `GET /health`, `GET /db-check`, and `GET /api/v1/talent/health` to monitor MongoDB connectivity, FastEmbed model load status, cache hit rate, latency, error rate, and vector index configuration.
5. **Sign Out:** Click **Sign Out** in the top navigation bar to end the admin session.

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

### 5. Applications, Withdrawal & Data Retention

- Apply with screening answers; view, withdraw (retained 365 days).
- Candidate-owned withdrawal; candidates never receive reviewer identities, recruiter notes, internal history, or evaluator decisions.
- Admin data-retention purge for expired withdrawn applications.

### 6. AI Screening & Review Queue

- AI-powered candidate screening (Gemini `gemini-3.5-flash-lite`) with per-criterion observations, overall score, recommendation, unanswered areas, uncertainty notes.
- Human-in-the-loop review queue: Approve / Reject / Override / Regenerate, with review-outcome stamping and history tracking.
- Screening stats (pending review, approved, rejected, overridden, failed, avg score, cost).

### 7. Admin Panel & Platform Operations

- Admin dashboard: platform stats (users, jobs, applications, screening reports), user/employer management, audit trail, abuse reports.
- Operational health & monitoring: `GET /health`, `GET /db-check`, `GET /api/v1/talent/health`, `GET /api/v1/admin/health/*`.
- Failed document/notification retry, index rebuild, expired screening report purge.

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

# Admin seeding (optional; creates admin user on first startup if configured)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=securepassword123
ADMIN_NAME=System Administrator

# Team invitation email (optional; leave empty to skip sending)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-pass
SMTP_FROM=no-reply@yourdomain.com
SMTP_FROM_NAME=Jobify
SMTP_USE_TLS=true
```

> **Note:** In production (`ENVIRONMENT=production`), `SECRET_KEY` must be set to a secure non-default value. Google sign-in is optional (`GOOGLE_CLIENT_ID` empty disables it). SMTP is also optional: when `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, or `SMTP_FROM` is empty, invitations are still created but no email is sent.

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

| Domain              | Method & Route                                                                                                                                       | Purpose                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Auth**            | `POST /auth/register`, `POST /auth/json-login`, `POST /auth/google`                                                                                  | Account registration, JWT login, Google OAuth                |
| **Jobs**            | `GET /jobs`, `POST /jobs`, `PATCH /jobs/{id}/status`, `POST /jobs/{id}/duplicate`                                                                    | Search, create, lifecycle transitions, clone                 |
| **Templates**       | `GET /jobs/templates`, `POST /jobs/templates`, `POST /jobs/templates/{id}/create`                                                                    | Reusable requisition templates                               |
| **Applications**    | `POST /applications`, `GET /applications/my`, `DELETE /applications/{id}`                                                                            | Apply with screening answers, view, withdraw (retained 365d) |
| **Talent Matching** | `GET /talent/match/{job_id}`, `GET /talent/recommended-jobs`, `POST /talent/feedback`, `GET /talent/health`                                          | Semantic matching, feedback, observability                   |
| **Pipeline**        | `GET/PUT /pipeline/jobs/{id}/stages`, `POST /pipeline/applications/{id}/transition`                                                                  | Configurable stages, concurrency-safe moves                  |
| **Collaboration**   | `POST /pipeline/applications/{id}/scorecards`, `POST /pipeline/applications/{id}/notes`, `POST /pipeline/applications/{id}/tasks`                    | Scorecards, internal/public notes, tasks, history            |
| **Verification**    | `POST /verification/portfolio`, `GET /verification/challenges`, `POST /verification/challenges/submit`, `GET /verification/candidates/{id}/evidence` | Portfolio links & isolated micro-tasks                       |

---

## One AI Suggestion Rejected & Why

**Suggestion:** Use a dedicated vector database (Pinecone/Weaviate) to store and query candidate embeddings instead of MongoDB, since it's purpose-built for similarity search and scales better.

**Why we rejected it:** It adds another infrastructure dependency, ongoing cost, and a sync layer between MongoDB (source of truth) and the vector store. Candidate embeddings are small (384-dim) and the candidate pool is modest, so in-process cosine scoring over MongoDB-stored embeddings is fast enough and keeps a single source of truth. MongoDB Atlas Vector Search (`$vectorSearch`) is used when available, with automatic fallback to in-process scoring when it isn't.

**What we did instead:** Store embeddings directly on user/job documents in MongoDB (with SHA-256 fingerprinting and model-version cache invalidation), and score in-process with `SemanticTalentMatchingService`. This avoids extra infrastructure while still supporting optional Atlas Vector Search indexing.

---

## SOLID Principles in Jobify 2.0

| Principle                     | One-line summary                            | Where used in our app                                                                                                                                    | File                                                                                 |
| ----------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **S — Single Responsibility** | One class/module, one reason to change      | Pure matching/scoring logic is separated from HTTP routing and MongoDB persistence                                                                       | `backend/app/services/talent_matching.py`                                            |
| **O — Open/Closed**           | Open for extension, closed for modification | Append-only `Scorecard`, `ApplicationNote`, `PipelineTask`, and `AuditEvent` records extend collaboration without mutating core application fields       | `backend/app/api/v1/pipeline.py`                                                     |
| **L — Liskov Substitution**   | A subclass must be usable as its base class | `TalentMatchResponse` extends `TalentCandidateResponse` and `JobMatchResponse` extends `JobResponse` without breaking base response contracts            | `backend/app/schemas/user.py`, `backend/app/schemas/job.py`                          |
| **I — Interface Segregation** | Many small interfaces beat one large one    | Role-scoped projections (`ApplicationResponse` for Candidates vs. `RecruiterApplicationResponse` for Recruiters) expose only what each role needs        | `backend/app/schemas/application.py`, `backend/app/services/application_workflow.py` |
| **D — Dependency Inversion**  | Both sides depend on an abstraction         | `SemanticTalentMatchingService` accepts an injectable `embedder` callable and `evaluate_in_sandbox` abstracts code execution behind `JOBIFY_SANDBOX_URL` | `backend/app/services/talent_matching.py`, `backend/app/services/sandbox_runner.py`  |

### Cohesion & Coupling Principles

| Principle         | One-line summary                                                         | Where used in our app                                                                                                                                                                     | File                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **High Cohesion** | Related responsibilities live together in one focused module             | Domain logic is grouped by responsibility: matching/scoring, IR evaluation, sandbox boundary, and application workflow projections each live in their own focused service                 | `backend/app/services/talent_matching.py`, `backend/app/services/matching_eval.py`, `backend/app/services/sandbox_runner.py`, `backend/app/services/application_workflow.py` |
| **Low Coupling**  | Modules interact through narrow contracts without depending on internals | Pure services have zero FastAPI or Motor/MongoDB imports; frontend pages talk to the backend only through a single Axios API layer (`api.js`) and shared search contract (`jobSearch.js`) | `frontend/src/services/api.js`, `frontend/src/utils/jobSearch.js`, `backend/app/core/database.py`                                                                            |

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
