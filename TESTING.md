# Testing — Jobify 2.0

## Rule-to-Test Traceability

| Rule                                                                                                                                                           | Test `file:line`                                      | If untested — what stops you                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Rule 1:** Candidates can only apply to `published`, unexpired Requisitions with valid screening answers                                                      | `backend/tests/test_job_requisitions.py:141-221`      | Expired or `draft` Requisitions could accept Applications and bypass knockout/required screening questions.         |
| **Rule 2:** Evaluations are split so Candidates only see Shared Feedback (no reviewer identity, decision, or internal notes)                                   | `backend/tests/test_application_workflow.py:130-185`  | Private `notes_internal` or `decision` fields could leak to Candidates in `/applications/my`.                       |
| **Rule 3:** Withdrawal retains the Application Record for the 365-day Retention Window; Recruiters cannot set `withdrawn`                                      | `backend/tests/test_application_workflow.py:70-128`   | Withdrawing would delete audit history, or Recruiters could disguise rejections as candidate withdrawals.           |
| **Rule 4:** Pipeline Stage transitions validate configured stages, enforce team auth, and reject stale versions (`409 Conflict`)                               | `backend/tests/test_pipeline_collaboration.py:21-106` | Concurrent Reviewers could silently overwrite each other's stage moves or move Applications to invalid stages.      |
| **Rule 5:** **Micro-Task** code never executes on the API host, **Portfolio Evidence** blocks SSRF, and evidence stays separate from **Semantic Match** scores | `backend/tests/test_verified_skills.py:19-115`        | Untrusted code could execute on the API server, SSRF URLs could probe internal hosts, or consent could be bypassed. |

---

## Coverage Summary

- **Rules tested:** **5 of 5** core rules have automated unit tests (**71 backend tests** total across 8 test files, plus `oxlint` and `vite build` on the frontend).
- **One weak test and why:** `test_reembedding_triggered_on_model_version_upgrade` (`backend/tests/test_matching_evaluation.py:174-205`) mocks `db.jobs.update_one` and `_encoder.embed_texts` in memory rather than testing against a real MongoDB instance and FastEmbed model; it proves the cache-invalidation branch runs, but does not catch real BSON serialization or model-download timeouts in production.

---

## Full Test Suite Breakdown (71 Backend Tests + Frontend Checks)

- **Testing Method:**
  - **Mock-Isolated Unit & Rule-Based Testing**
  - **Integrated Testing** (live endpoint smoke tests for auth, admin, talent match, screening, messaging, data retention; LLM integration tests; database & seeding verification)
  - **Static/Build Verification** (frontend build + lint, backend pytest suite)
  - **Automated Test Scripts** (debug/smoke scripts for reproducible demo data)

| Test File                                       | Count | Testing Type & Coverage                                                                                                                      |
| ----------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/tests/test_application_workflow.py`    | 15    | **Domain Rule & Lifecycle Testing:** stage transitions, withdrawal retention (365 days), role-scoped projections, interviews                 |
| `backend/tests/test_talent_matching.py`         | 13    | **Unit & Privacy-Shape Testing:** skill overlap, ranking, semantic similarity, PII/contact-detail exclusion                                  |
| `backend/tests/test_job_requisitions.py`        | 11    | **Domain Rule & Lifecycle Testing:** structured requisitions, screening validation, deadlines, templates                                     |
| `backend/tests/test_google_oauth.py`            | 10    | **Auth & Security Testing:** Google ID-token verification, issuer/audience/expiry/JWKS checks                                                |
| `backend/tests/test_matching_evaluation.py`     | 8     | **IR Evaluation, Fairness & Observability Testing:** NDCG@k/MRR/Precision@k, 0.0 subgroup disparity, lexical fallback, metrics, re-embedding |
| `backend/tests/test_pipeline_collaboration.py`  | 5     | **Authorization & Concurrency Testing:** team RBAC, independent scorecards, `409` optimistic concurrency, candidate-visible notes            |
| `backend/tests/test_verified_skills.py`         | 5     | **Security, Consent & Boundary Testing:** SSRF protection, consent, no-host-execution sandbox, rubric overrides, signal separation           |
| `backend/tests/test_messaging_notifications.py` | 4     | **Access Control & Rate-Limit Testing:** participant access control, `429` rate limiting, abuse reporting, unread counts                     |
| `frontend/` (`npm run lint` & `npm run build`)  | —     | **Static Analysis & Build Testing:** `oxlint` (0 errors) and Vite production bundle (`148 modules transformed`)                              |
