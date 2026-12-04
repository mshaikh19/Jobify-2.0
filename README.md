# Jobify 2.0

Jobify is a full-stack recruitment platform built with **React**, **FastAPI**, and **MongoDB**. Its core unit of work is a **structured requisition**: a recruiter defines the role, must-have and nice-to-have skills, screening questions, interview stages, hiring team, compensation, location, and an application deadline once. Those same fields then drive candidate search, talent matching, application screening, and the ATS pipeline.

## Live demo

| Surface | URL |
| --- | --- |
| Web app | https://jobify-2-0.vercel.app |
| API health | https://jobify-2-0.onrender.com/health |
| API docs | https://jobify-2-0.onrender.com/docs |

## What a structured requisition powers

1. **Matching** — `must_have_skills`, `nice_to_have_skills`, `seniority`, `min_experience_years`, `max_experience_years`, and `work_arrangement` are read by `TalentMatchingService` (`backend/app/services/talent_matching.py:288-366`).
2. **Screening** — required `screening_questions`, single-choice validation, and `knockout_answer` are enforced server-side before an application is stored (`backend/app/api/v1/applications.py:34-73`).
3. **Pipeline** — configured `interview_stages` are returned by the requisition pipeline endpoint (`backend/app/api/v1/jobs.py:567-581`) and shown in the recruiter ATS (`frontend/src/pages/employer/AtsPipelinePage.jsx:76-110`).
4. **Lifecycle** — a requisition moves through `draft → published → paused → closed` with history, and illegal transitions are rejected (`backend/app/api/v1/jobs.py:42-48`, `backend/app/api/v1/jobs.py:203-234`).
5. **Reuse** — built-in and saved templates pre-fill the structured parts, and cloning creates a fresh draft (`backend/app/services/requisition_templates.py:46-147`, `backend/app/api/v1/jobs.py:584-606`).

Candidate-facing search only returns `published` (including legacy `active`) requisitions whose deadline has not passed (`backend/app/api/v1/jobs.py:40`, `backend/app/api/v1/jobs.py:408-418`).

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
```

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

The backend suite covers the structured requisition schema, lifecycle transitions, legacy-status normalisation, saved templates, matching signals, screening enforcement, and deadline enforcement. See [`TESTING.md`](TESTING.md) for the rule-to-test table and the honest weak-test note.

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
| `PATCH` | `/applications/{id}/status` | Advance an application through the ATS |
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
│   │   ├── api/v1/          # Auth, jobs, applications, talent, uploads, messages
│   │   ├── core/            # Config, database, security
│   │   ├── schemas/         # Pydantic contracts (job.py, application.py, user.py)
│   │   └── services/        # Talent matching, requisition templates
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

Candidate-facing compensation, location source, and company-verification badges are read from the requisition or employer record rather than hard-coded marketing copy (`backend/app/api/v1/jobs.py:157-168`, `backend/app/api/v1/auth.py:278-287`). Landing-page counts are derived from live published requisitions (`frontend/src/pages/public/LandingPage.jsx:49`). Seed/demo records are platform data, not customer case studies; the landing page does not present invented customer counts or testimonials.
