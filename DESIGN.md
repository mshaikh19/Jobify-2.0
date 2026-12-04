# Design — Jobify 2.0

This document uses the vocabulary in [`UBIQUITOUS_LANGUAGE.md`](UBIQUITOUS_LANGUAGE.md). A **Requisition** is the structured hiring record; a **Candidate** applies; a **Recruiter** manages the **Requisition Status** and advances an **Application** through **Pipeline Stages**; a **Requisition Template** is a reusable default set, not a live requisition.

## 1. Five product rules (and where they are enforced)

### Rule 1 — A structured requisition is validated and normalised before it is stored

Required strings, salary ranges, experience ranges, skill lists, and screening-question options must be coherent at the contract boundary. Blank strings are removed, duplicate skills are collapsed case-insensitively, and `salary_min > salary_max` or `min_experience_years > max_experience_years` is rejected.

- Enforced at `backend/app/schemas/job.py:115-120` (single-choice questions need at least two options) and `backend/app/schemas/job.py:167-182` (list cleaning plus range validation).
- The publish path additionally requires a role description and at least one core requirement: `frontend/src/components/PostJobModal.jsx:190-197`.
- Why this matters: every downstream feature — matching, filters, salary sorting, screening — reads these fields. Invalid input at this point becomes wrong ranking or a broken filter later.

### Rule 2 — Requisition Status changes are explicit, legal, and audited

A requisition may only move along the transition table. Every accepted change appends a `status_history` entry with the actor and optional note. Publishing stamps `published_at`; closing stamps `closed_at`; reopening clears the stale close timestamp.

- Transition table: `backend/app/api/v1/jobs.py:42-48`.
- Validation and history construction: `backend/app/api/v1/jobs.py:203-234`.
- Status route: `backend/app/api/v1/jobs.py:609-618`.
- History shape: `backend/app/schemas/job.py:130-134`.
- Why this matters: a candidate must be able to trust whether a requisition is open, and an employer must be able to explain who paused or closed it.

### Rule 3 — Candidate-facing data is sourced, normalised, and never over-claimed

Candidate search only returns `published` (including legacy `active`) requisitions whose deadline has not passed. Legacy `active` is serialised as `published`. Compensation is shown only when it contains a real value; location carries its source; company verification comes from the employer record and is copied to existing requisitions when verification changes.

- Public statuses and deadline filter: `backend/app/api/v1/jobs.py:40`, `backend/app/api/v1/jobs.py:408-418`.
- Legacy normalisation and sourced claims: `backend/app/api/v1/jobs.py:137-140`, `backend/app/api/v1/jobs.py:157-168`.
- Verification sync: `backend/app/api/v1/auth.py:278-287`.
- Candidate-facing rendering: `frontend/src/components/JobApplyModal.jsx:329-358`; selectable role brief `frontend/src/pages/jobs/ExploreJobsPage.jsx:405-426`.
- Why this matters: the platform must not invent a salary, a location, a badge, or a live vacancy.

### Rule 4 — Structured skills, experience, seniority, and arrangement are real matching signals

Matching is not only keyword overlap. Must-have coverage carries a larger bonus than nice-to-have coverage. Experience range, seniority, and work arrangement add separate signals, and the response exposes the breakdown so a recruiter can see why a candidate ranked where they did.

- Weights: `backend/app/services/talent_matching.py:48-52`.
- Structured scoring: `backend/app/services/talent_matching.py:307-325`.
- Breakdown returned to the API: `backend/app/services/talent_matching.py:340-357`.
- Requisition-to-profile adapter: `backend/app/api/v1/talent.py:38-53`.
- Why this matters: a recruiter who fills in must-have skills expects the talent pool to change, not just the job card.

### Rule 5 — Screening questions and deadlines are enforced before an application is accepted

The server rejects an application when the requisition is `draft`, `paused`, `closed`, past its deadline, already applied to, missing a required screening answer, using an option that is not offered, or matching a knockout answer. The client mirrors the same rules so the candidate sees the blocker before submitting, but the server is the authority.

- Screening and deadline helpers: `backend/app/api/v1/applications.py:21-73`.
- Status and deadline gate: `backend/app/api/v1/applications.py:87-93`.
- Screening answers persisted with the application: `backend/app/api/v1/applications.py:104-118`.
- Client-side blockers and validation: `frontend/src/components/JobApplyModal.jsx:12-24`, `frontend/src/components/JobApplyModal.jsx:81-99`.
- Why this matters: a configured screening rule that is not enforced is only decoration.

## 2. Three design decisions

### Decision 1 — Model the structured requisition in the API contract first

**Principle:** put the domain in one explicit contract, then let the UI, matcher, and ATS consume it. Do not let each feature invent its own subset of a job.

**Where:** `backend/app/schemas/job.py:137-160` (`JobCreate`), `backend/app/schemas/job.py:240-278` (`JobResponse`), and `backend/app/api/v1/jobs.py:125-171` (`_serialize_job`).

**Before / why changed:** before this change, a requisition was essentially a thin job card — title, description, location, salary text, and a free-text requirements list. Matching could only use text overlap, the ATS had no configured stages to show, and the application form had no screening questions. Those features would have required three private data shapes and three chances to drift. The expanded contract makes the recruiter form, search cards, matching adapter, screening validator, and pipeline endpoint read the same fields; `_serialize_job` also backfills legacy documents so old rows stay readable.

### Decision 2 — Represent availability as a lifecycle state machine with an audit history

**Principle:** availability is a set of named states and legal transitions, not a boolean that any update can flip.

**Where:** `backend/app/api/v1/jobs.py:42-48`, `backend/app/api/v1/jobs.py:203-234`, `backend/app/api/v1/jobs.py:609-618`.

**Before / why changed:** the older model exposed a two-value `active`/`closed` toggle through the generic update route. There was no draft to prepare a requisition privately, no pause to stop applications temporarily, and no record of who changed what. The new state machine gives `draft`, `published`, `paused`, and `closed` with allowed edges, rejects illegal jumps with a 400, appends a history entry in the same Mongo `$set`, and keeps `active` as a read-time legacy alias. The employer jobs page now exposes the relevant actions per state (`frontend/src/pages/employer/EmployerJobsPage.jsx:173-186`) and a history view (`frontend/src/pages/employer/EmployerJobsPage.jsx:238-275`).

### Decision 3 — Search is server-driven, bounded, escaped, and described by one shared frontend contract

**Principle:** one definition of a search, one safe query builder, and server-side sort/pagination. The client should not be able to turn a keyword into an expensive or unsafe database query.

**Where:** `backend/app/api/v1/jobs.py:86-89` (`_escape_regex`), `backend/app/api/v1/jobs.py:390-549` (validated filters, `$and` clauses, sort, pagination metadata), `frontend/src/utils/jobSearch.js:97-128` (`buildJobSearchParams`), and `frontend/src/App.jsx:182-206` (one search path; landing resets advanced filters).

**Before / why changed:** Landing and Explore previously assembled their own query parameters, and keyword terms were interpolated into Mongo regexes. A landing search could also inherit advanced filters left on Explore, so the same visible search produced different results. Now user input is split into at most eight tokens, each escaped with `re.escape` and capped at 100 characters (`_escape_regex`); independent filters are ANDed through `and_clauses` rather than overwriting each other; the API returns `{ items, pagination, sort, query, filters }`; and both screens serialise through one function. The landing handler explicitly starts from `DEFAULT_JOB_SEARCH` (`frontend/src/App.jsx:202-206`).

## 3. Boundary and protected dependency

**Boundary:** `TalentMatchingService` is a pure in-process boundary. It accepts only `JobProfile` and `CandidateProfile` dataclasses (`backend/app/services/talent_matching.py:74-103`), imports only the standard library (`backend/app/services/talent_matching.py:17-21`), and returns `MatchResult` objects (`backend/app/services/talent_matching.py:65-72`). It has no MongoDB, FastAPI, request, or response types.

**Protected dependency:** the algorithm must not depend on MongoDB documents or HTTP. The API adapter `backend/app/api/v1/talent.py:38-75` translates stored documents into the profile dataclasses, and the route calls the service at `backend/app/api/v1/talent.py:106-110`. Tests instantiate the service directly without a database (`backend/tests/test_talent_matching.py:38-43`, `backend/tests/test_job_requisitions.py:117-140`). This protects deterministic scoring and makes a future model swap possible behind the same profile contract.

## 4. AI-use notes

AI assistance was used to draft the expanded schema, API routes, recruiter and candidate UI, tests, and this documentation set. AI output was treated as a proposal, not evidence.

**What was verified by hand or by tool:**

- `python -m pytest -q` in `backend/` → **20 passed**.
- `npm run build` in `frontend/` → production build succeeds.
- `npm run lint` in `frontend/` → no errors; pre-existing warnings remain in files not touched by this work.
- Every `file:line` citation in this document was re-read from the current working tree after the final edits.
- The matching service is deterministic Python; it is not described as an LLM or as "AI matching" in the product claims.

**Rejected AI suggestion 1 — interpolate the raw keyword into a MongoDB `$regex` (and consider `$where`).**

Rejected because user input would become executable regex, opening a denial-of-service and injection path, and `$where` would allow server-side JavaScript. The adopted design splits, bounds, and escapes tokens with `re.escape`, caps the result at eight tokens of 100 characters, and combines independent filters with `$and` (`backend/app/api/v1/jobs.py:86-89`, `backend/app/api/v1/jobs.py:409-441`). The regression test is `backend/tests/test_job_requisitions.py:75-78`.

**Rejected AI suggestion 2 — hard-code impressive landing-page metrics and testimonials.**

Rejected because the project rules require sourced claims. The landing page instead derives counts from live requisitions, and candidate-facing compensation, location, and verification values come from the requisition or employer record (`backend/app/api/v1/jobs.py:157-168`). The honest "Not disclosed" / "Not confirmed" states are visible in the apply modal (`frontend/src/components/JobApplyModal.jsx:329-358`).

**Residual risk:** frontend behaviour is verified by build and manual flow, not by a component-test runner. `TESTING.md` records that gap rather than implying coverage that does not exist.
