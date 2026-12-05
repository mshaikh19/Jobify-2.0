# Testing — Jobify 2.0

This document maps the five product rules in [`DESIGN.md`](DESIGN.md#1-five-product-rules-and-where-they-are-enforced) to executable tests. A citation is a real test function in the current working tree, not a planned test.

## 1. How to run

From the repository root:

```bash
cd backend
python -m pytest -q
cd ..
npm --prefix frontend run build
npm --prefix frontend run lint
```

The backend command must run inside `backend/` so `app.*` imports resolve. Expected backend result: **20 passed**. The suite is `backend/tests/test_job_requisitions.py` (11 tests) plus `backend/tests/test_talent_matching.py` (9 tests). There is no frontend component-test runner; frontend coverage is limited to a production build and lint, and that limitation is stated again in §4.

## 2. Rule → test → consequence of leaving it untested

| Product rule | Executable test | What stops you if it is untested |
| --- | --- | --- |
| **Rule 1 — Structured requisition input is validated and normalised.** Skills are trimmed, de-duplicated case-insensitively, blanks dropped, and salary/experience ranges must be ordered. | `backend/tests/test_job_requisitions.py:41-63` — `test_job_create_cleans_and_validates_structured_fields` | Duplicate and blank skills reach matching and filters; inverted salary or experience ranges reach salary sorting and candidate filters; the recruiter form appears to save while the data is unusable. |
| **Rule 2 — Requisition Status changes are explicit, legal, and audited.** Only allowed transitions succeed; each accepted change records history; illegal jumps are rejected. | `backend/tests/test_job_requisitions.py:81-96` — `test_status_transitions_enforce_lifecycle` | A paused or closed requisition could be silently reopened, a draft could jump to paused, and no audit trail would explain who changed availability. |
| **Rule 3 — Candidate-facing data is sourced and normalised.** Legacy `active` is read as `published`; work arrangement, seniority, compensation disclosure, and location source are backfilled. | `backend/tests/test_job_requisitions.py:99-106` — `test_serialization_backfills_legacy_jobs_and_claims` | Old `active` requisitions disappear from candidate search or show an unfilled arrangement/seniority; a salary label without a number is presented as disclosed compensation. |
| **Rule 4 — Structured skills, experience, seniority, and arrangement are real matching signals.** Must-have coverage outweighs nice-to-have coverage; in-range experience and seniority improve rank. | `backend/tests/test_job_requisitions.py:117-140` — `test_structured_must_have_skills_boost_match_score`; `backend/tests/test_job_requisitions.py:143-185` — `test_experience_and_arrangement_signals_boost_match_score` | The recruiter fills in must-have skills and an experience band, but the talent pool ranks exactly as it did before; the structured form becomes decorative. |
| **Rule 5 — Screening questions and deadlines are enforced before an application is accepted.** Required answers and knockout answers block submission; a passed deadline blocks submission. | `backend/tests/test_job_requisitions.py:196-215` — `test_screening_validation_enforces_required_and_knockout_answers`; `backend/tests/test_job_requisitions.py:218-220` — `test_deadline_rejects_late_applications` | A candidate can submit without a required answer, or after the stated deadline, and the hiring team receives an application that violates the requisition's own rules. |

**Count: 5 of 5 product rules have at least one automated backend test.** This is unit-level coverage of the schema, helpers, matcher, and validators. The FastAPI route wiring (`list_jobs`, `apply_for_job`, `change_job_status`) is not exercised through an HTTP client or a test database; those paths are covered by reading the code, the frontend build, and manual end-to-end checks.

## 3. Supporting tests

These do not map to a separate product rule, but they protect decisions cited in `DESIGN.md`.

| Behaviour | Test | Why it matters |
| --- | --- | --- |
| User keyword input is escaped and bounded before becoming a Mongo regex | `backend/tests/test_job_requisitions.py:75-78` — `test_user_regex_input_is_escaped_and_bounded` | Prevents regex injection and unbounded keyword queries. |
| Single-choice screening questions require at least two options | `backend/tests/test_job_requisitions.py:66-72` — `test_screening_question_requires_options_for_single_choice` | Prevents an unanswerable choice question. |
| Built-in templates are returned as independent deep copies | `backend/tests/test_job_requisitions.py:109-114` — `test_templates_are_returned_as_independent_copies` | One employer's edit cannot mutate the system template for everyone. |
| Free-text experience ("5 years", "3-6 yrs", "Fresher") becomes a usable number | `backend/tests/test_job_requisitions.py:188-193` — `test_parse_years_experience_handles_free_text` | Structured matching still works for legacy candidate profiles. |
| Exact skill match, no-match, ordering, empty requirements, top-k, weight validation, location, and category | `backend/tests/test_talent_matching.py:38`, `:46`, `:54`, `:65`, `:73`, `:93`, `:100`, `:110` | Protects the matching boundary's baseline behaviour while structured signals are layered on top. |

## 4. Weak test (named honestly)

**Weak test:** `backend/tests/test_talent_matching.py:81-90` — `test_min_score_filters_results`.

**Why it is weak:** its name says it tests minimum-score filtering, but the filter is applied inside the test itself:

```python
results = [r for r in results if r.score >= 50]
```

The production filter lives in the API route at `backend/app/api/v1/talent.py:116-117`:

```python
if result.score < min_score:
    continue
```

The test would still pass if that API branch were deleted. It verifies the scoring distribution, not the feature its name claims. A stronger test would construct the route with a fake database or extract the filter into a pure helper and assert that a below-threshold result is excluded.

A second, smaller weakness is `backend/tests/test_talent_matching.py:110-117` — `test_category_match_boosts_score`. It asserts `>=`, so a tie passes even when the category bonus is not applied. It is retained as a regression guard, not as proof that category weighting works.

## 5. Coverage gaps and residual risk

- No HTTP-level integration test creates a requisition, publishes it, applies with screening answers, and advances the application through the ATS. The pieces are unit-tested and the UI was exercised manually, but the full route chain is not automated.
- No frontend component or browser test exists. `npm run build` proves the bundle compiles; it does not prove a modal renders the right deadline or that a disabled apply button is disabled for the right reason.
- The Mongo indexes in `backend/app/core/database.py:34-50` are not asserted by a test. A missing index would degrade search performance without failing the suite.
- Matching uses `re.escape` and bounded tokens, but there is no load test proving search latency at production data volume.

These gaps are recorded so the team does not mistake a green suite for complete end-to-end coverage.
