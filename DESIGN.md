# Design — Jobify 2.0

All domain terms in this document follow [`UBIQUITOUS_LANGUAGE.md`](UBIQUITOUS_LANGUAGE.md).

---

## 1. Five Rules the Product Enforces

1. **A Candidate can only see and apply to a `published` Requisition whose deadline has not passed.** Draft, paused, closed, and expired requisitions are rejected server-side before an Application Record is created.
2. **An Evaluation is split into Shared Feedback for the Candidate and private deliberation for the Recruiter.** A Candidate never receives reviewer identities, `decision`, `notes_internal`, or legacy `recruiter_notes`.
3. **A Withdrawal retains the Application Record for the 365-day Retention Window instead of deleting it.** Only an admin purge after `retention_until` may delete the record, and a Recruiter cannot transition an Application into `withdrawn`.
4. **Pipeline Stage transitions are validated and concurrency-safe.** An Application can only move to a configured stage, and stale updates (`expected_version` mismatch) are rejected with `409 Conflict` rather than silently overwriting another Reviewer's work.
5. **Submitted Micro-Task code never executes on the API host, and Portfolio Evidence stays separate from Semantic Match scores.** Candidate Portfolio Evidence blocks private/loopback URLs, requires explicit consent, and is never mixed into the Semantic Match ranking score.

---

## 2. Three Design Decisions

### Decision 1: Role-Scoped Projections Instead of Separate Collections

- **Principle applied:** Single Responsibility Principle (SRP) & Interface Segregation — one canonical `Application Record` is stored, while Candidate and Recruiter endpoints expose distinct projections (`ApplicationResponse` vs. `RecruiterApplicationResponse`).
- **Lives at:** `backend/app/services/application_workflow.py:340-395` and `backend/app/schemas/application.py:218-230`
- **Before & why changed:** Previously, a single `ApplicationResponse` schema returned `recruiter_notes` and raw status fields directly from MongoDB, risking leakage of internal notes to Candidates. Splitting `candidate_view()` and `recruiter_view()` guarantees role-scoped visibility in one place.

### Decision 2: Optimistic Concurrency & Append-Only Collaboration Records

- **Principle applied:** Open/Closed Principle (OCP) & Data Integrity — **Scorecard**, **ApplicationNote**, **PipelineTask**, and **Audit Event** are append-only collections rather than mutating a single `recruiter_notes` string on the Application Record.
- **Lives at:** `backend/app/api/v1/pipeline.py:165-225` and `backend/app/api/v1/pipeline.py:242-310`
- **Before & why changed:** Previously, `PATCH /applications/{id}/status` overwrote a single `recruiter_notes` field and had no version check, so two Reviewers could silently overwrite each other's notes and stage changes. Adding `expected_version` (`409 Conflict`) and append-only records preserves every Reviewer's input and audit history.

### Decision 3: Lazy Model Loading with Monitored Deterministic Fallback

- **Principle applied:** Dependency Inversion / Clean Boundary — `SemanticTalentMatchingService` accepts an injectable `embedder` and delegates scoring to pure-Python functions, with `rank_candidates_lexical_fallback` when the local FastEmbed model is unavailable.
- **Lives at:** `backend/app/services/talent_matching.py:118-146` and `backend/app/api/v1/talent.py:290-335`
- **Before & why changed:** Previously, if FastEmbed failed to download or initialize, the `/talent` endpoints raised `503 Service Unavailable` and broke the UI. Wrapping model failure with a monitored `lexical_fallback` mode keeps search available while surfacing an explicit `uncertainty_note` to the user.

---

## 3. System Boundary

- **Where core logic stops and the outside world begins:**
  1. **Isolated Sandbox & External AI Boundary** (`backend/app/services/sandbox_runner.py:15-58` and `backend/app/services/ai_screening.py:10-75`): Core matching, workflow, and rubric logic never directly executes untrusted Candidate code or hardcodes LLM HTTP calls. `evaluate_in_sandbox()` isolates **Micro-Task** evaluation behind `JOBIFY_SANDBOX_URL` (falling back to static rubric checks with `host_execution=False`), and `ai_screening.py` wraps `google.genai` behind an optional boundary so the API and tests never crash if the external SDK or key is absent.
  2. **Database Boundary** (`backend/app/core/database.py:18-22`): Pure domain services (`talent_matching.py`, `application_workflow.py`, `matching_eval.py`) operate on plain dataclasses/dicts with zero MongoDB/Motor imports, protecting business rules from database driver coupling.

---

## 4. AI Use

- **Tools used & for what (in plain terms):** Antigravity AI helped us build the whole app end-to-end — backend (schemas, API routes, MongoDB, auth, jobs, applications, talent matching, ATS pipeline, collaboration, verification, messaging, notifications, admin, AI screening) and frontend (React pages, components, routing, toasts, skeletons, empty states). It also helped with Google OAuth, Gmail SMTP invites, the CustomSelect dropdown, seeded demo candidates, real-time chat, the admin dashboard, data retention, and fixing cross-branch test/import mismatches and UI bugs.

- **One AI suggestion rejected & why:** An early suggestion proposed storing and querying candidate embeddings in a dedicated vector database (Pinecone/Weaviate) instead of MongoDB, since it is purpose-built for similarity search. We **rejected** it because it adds another infrastructure dependency, cost, and a sync layer between MongoDB and the vector store. Candidate embeddings are small (384-dim) and the pool is modest, so in-process cosine scoring over MongoDB-stored embeddings is fast enough and keeps a single source of truth. Instead, embeddings are stored directly on user/job documents in MongoDB (with SHA-256 fingerprinting and model-version cache invalidation), scored in-process, with optional MongoDB Atlas `$vectorSearch` when available.

---

## 5. Architecture Principles (SOLID, Cohesion & Coupling)

- **SOLID:** Applied across `talent_matching.py` (SRP & DIP), `pipeline.py` (OCP append-only records), `user.py` / `job.py` (LSP response subtypes), `application.py` / `application_workflow.py` (ISP role-scoped projections), and `sandbox_runner.py` (DIP).
- **High Cohesion & Low Coupling:** Pure domain services (`talent_matching.py`, `matching_eval.py`, `sandbox_runner.py`, `application_workflow.py`) have zero FastAPI or Motor/MongoDB imports, and the React frontend communicates with the backend exclusively through `frontend/src/services/api.js` and `frontend/src/utils/jobSearch.js`. See [`README.md`](README.md) for the full file-by-file mapping.
