# Jobify 2.0

Jobify is a full-stack recruitment platform built with **React**, **FastAPI**, and **MongoDB**. Its core unit of work is a **structured requisition**: a recruiter defines the role, must-have and nice-to-have skills, screening questions, interview stages, hiring team, compensation, location, and an application deadline once. Those same fields then drive candidate search, talent matching, application screening, and the ATS pipeline.

Candidates follow a retained **Application Record** with a privacy-safe next step, interview invitations they can accept or answer with availability, and shared feedback. Recruiters see the same current **Pipeline Stage** plus the internal record: reviewers, evaluations, private notes, and interview controls. Each role receives only the projection it is authorized to read.

## Live demo

| Surface | URL |
| --- | --- |
| Web app | https://jobify-2-0.vercel.app |
| API health | https://jobify-2-0.onrender.com/health |
| API docs | https://jobify-2-0.onrender.com/docs |

## What a structured requisition powers

1. **Matching** — `must_have_skills`, `nice_to_have_skills`, `seniority`, `min_experience_years`, `max_experience_years`, and `work_arrangement` are read by `TalentMatchingService` (`backend/app/services/talent_matching.py:288-366`).
2. **Screening** — required `screening_questions`, single-choice validation, and `knockout_answer` are enforced server-side before an application is stored (`backend/app/api/v1/applications.py:43-95`).
3. **Pipeline** — configured `interview_stages` are returned by the requisition pipeline endpoint (`backend/app/api/v1/jobs.py:570-585`); the recruiter ATS renders one column per Pipeline Stage and mirrors the server transition table in its menu (`frontend/src/pages/employer/AtsPipelinePage.jsx:5-23`, `frontend/src/pages/employer/AtsPipelinePage.jsx:54-61`).
4. **Lifecycle** — a requisition moves through `draft → published → paused → closed` with history, and illegal transitions are rejected (`backend/app/api/v1/jobs.py:42-48`, `backend/app/api/v1/jobs.py:203-234`).
5. **Reuse** — built-in and saved templates pre-fill the structured parts, and cloning creates a fresh draft (`backend/app/services/requisition_templates.py:46-147`, `backend/app/api/v1/jobs.py:587-609`).
6. **Candidate lifecycle** — applications move through a validated, idempotent transition table with reviewers, evaluations, interviews, and a retained withdrawal (`backend/app/services/application_workflow.py:30-39`, `backend/app/services/application_workflow.py:235-337`).
7. **Role-scoped visibility** — candidate and recruiter views are separate projections of one document, so the candidate never receives reviewer identities, `recruiter_notes`, internal history notes, or the evaluator's recommendation (`backend/app/services/application_workflow.py:368-395`).
8. **Google sign-in** — the browser posts a Google Identity Services ID token to `POST /api/v1/auth/google`; the server verifies it against Google's JWKS before creating or linking the account (`backend/app/core/google_oauth.py:86-125`, `backend/app/api/v1/auth.py:240-333`).

Candidate-facing search only returns `published` (including legacy `active`) requisitions whose deadline has not passed (`backend/app/api/v1/jobs.py:40`, `backend/app/api/v1/jobs.py:411-421`).

## Tech stack

- **Frontend:** React 19, Vite, TailwindCSS v4, Axios, Socket.IO client
- **Backend:** Python 3.11, FastAPI, Uvicorn, Motor (async MongoDB), Pydantic v2, PyJWT
- **Database:** MongoDB Atlas or a local MongoDB instance
- **Matching:** deterministic, dependency-free scoring service (no external ML call)

## Run locally (4 commands)

Run these from the repository root:

```bash
pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload
npm --prefix frontend install
npm --prefix frontend run dev
```

Before starting the backend, create `backend/.env` with the database and auth settings:

```env
MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=jobify
SECRET_KEY=replace-with-a-random-secret-at-least-32-characters-long
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
FRONTEND_URL=http://localhost:5173
```

Google sign-in is optional. Leave `GOOGLE_CLIENT_ID` empty to disable it; `POST /api/v1/auth/google` then returns `503`. Set the same client ID as `VITE_GOOGLE_CLIENT_ID` in `frontend/.env` so the Google Identity Services button can issue the ID token. `GOOGLE_CLIENT_ID` accepts a comma-separated list when one deployment serves more than one origin. Add `http://localhost:5173`, `http://127.0.0.1:5173`, and the deployed frontend origin to the OAuth client's authorized JavaScript origins.

Use your MongoDB Atlas connection string in place of the local URL if needed. The API starts even when MongoDB is unreachable; use `GET /health` for liveness and `GET /db-check` for connectivity. The frontend reads `VITE_API_URL` (default `http://127.0.0.1:8000`) from `frontend/.env`.

- Web app: `http://localhost:5173`
- API: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`

## Verify the submission

```bash
cd backend
python -m pytest -q
cd ..
npm --prefix frontend run build
npm --prefix frontend run lint
```

The backend suite covers the structured requisition schema, lifecycle transitions, legacy-status normalisation, saved templates, matching signals, screening enforcement, deadline enforcement, Google ID-token verification, application transitions, withdrawal retention, interview state, and candidate/recruiter projections — **45 passed** (11 requisition, 9 matching, 10 Google sign-in, 15 application lifecycle). See [`TESTING.md`](TESTING.md) for the rule-to-test table and the honest weak-test note.

## Key API routes

All application routes are mounted under `/api/v1`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/jobs` | Search published, unexpired requisitions with filters, sorting, and pagination |
| `GET` | `/jobs/{id}` | Read one requisition and its structured fields |
| `POST` | `/jobs` | Create a requisition as `draft` or `published` |
| `PUT` | `/jobs/{id}` | Update a requisition (including a validated status change) |
| `PATCH` | `/jobs/{id}/status` | Change lifecycle state and append history |
| `POST` | `/jobs/{id}/duplicate` | Clone a requisition as a draft |
| `GET` | `/jobs/{id}/pipeline` | Read configured interview stages, questions, and hiring team |
| `GET` | `/jobs/templates` | List built-in and employer-saved templates |
| `POST` | `/jobs/templates` | Save a requisition as a reusable template |
| `POST` | `/jobs/templates/{id}/create` | Create a requisition from a template |
| `POST` | `/applications` | Apply with screening answers (status and deadline enforced) |
| `GET` | `/applications/my` | Read the candidate's projected application records |
| `GET` | `/applications/job/{job_id}` | Read the recruiter projection for one requisition |
| `GET` | `/applications/{id}` | Read one application scoped to the viewer's role |
| `DELETE` | `/applications/{id}` | Withdraw as the candidate; retains the record for 365 days |
| `PATCH` | `/applications/{id}/status` | Advance a Pipeline Stage through the validated transition table |
| `PATCH` | `/applications/{id}/reviewers` | Assign reviewers (recruiter only) |
| `POST` | `/applications/{id}/evaluations` | Add an evaluation (recruiter only) |
| `POST` | `/applications/{id}/interviews` | Propose or schedule an interview |
| `PATCH` | `/applications/{id}/interviews/{interview_id}` | Update or cancel an interview |
| `POST` | `/applications/{id}/interviews/{interview_id}/respond` | Candidate accepts, declines, or sends availability |
| `GET` | `/notifications` | Read the signed-in user's in-app notification feed |
| `POST` | `/notifications/{id}/read` | Mark one notification read |
| `POST` | `/notifications/read-all` | Mark all notifications read |
| `POST` | `/auth/google` | Verify a Google ID token and create or link the account |
| `POST` | `/admin/applications/purge-withdrawn` | Delete only withdrawals past `retention_until` (admin only) |
| `GET` | `/talent/match/{job_id}` | Rank candidates for a requisition |

## Project documents

- [`UBIQUITOUS_LANGUAGE.md`](UBIQUITOUS_LANGUAGE.md) — domain vocabulary, code locations, and resolved ambiguities.
- [`DESIGN.md`](DESIGN.md) — five enforced product rules, design decisions, boundaries, and AI-use notes.
- [`TESTING.md`](TESTING.md) — rule-to-test traceability, coverage count, and weak-test analysis.

## Repository layout

```text
Jobify/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # Auth, jobs, applications, notifications, talent, uploads, messages
│   │   ├── core/            # Config, database, security, Google ID-token verification
│   │   ├── schemas/         # Pydantic contracts (job.py, application.py, user.py)
│   │   └── services/        # Talent matching, requisition templates, application workflow, notifications
│   └── tests/
├── frontend/
│   └── src/
│       ├── components/      # PostJobModal, JobApplyModal, shared UI
│       ├── pages/           # Public, candidate, employer screens
│       ├── services/        # Axios API layer
│       └── utils/           # Shared job-search contract
├── render.yaml              # Render backend + database blueprint
└── README.md
```

## Data honesty

Candidate-facing compensation, location source, and company-verification badges are read from the requisition or employer record rather than hard-coded marketing copy (`backend/app/api/v1/jobs.py:157-168`, `backend/app/api/v1/auth.py:520-529`). Landing-page counts are derived from live published requisitions (`frontend/src/pages/public/LandingPage.jsx:49`). Seed/demo records are platform data, not customer case studies; the landing page does not present invented customer counts or testimonials.
