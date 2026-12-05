# Jobify 2.0 — Module-wise Remaining Work Report

**Assessment date:** 4 December 2026  
**Scope:** Repository-level review of the current application against the proposed Jobify 2.0 product brief. This report distinguishes working foundations from partially implemented UI and capabilities that are still proposed. It is not a runtime, deployment, or security audit.

**Implementation update:** Feature D now has an initial end-to-end semantic matching slice: local embeddings, candidate opt-in, recruiter-to-candidate ranking, candidate job recommendations, and match explanations. Remaining evaluation and scale work is listed under module D.

## 1. Executive summary

Jobify already has a meaningful job-board foundation: a React frontend, FastAPI backend, MongoDB persistence, JWT authentication, job postings, applications, saved jobs, resume uploads, messaging endpoints, and recruiter/candidate screens. The ATS screen is visually arranged as a Kanban board, but its data model is still a single application status plus one recruiter-notes field.

The repository already has a deterministic talent-ranking prototype, and Feature D now adds an initial embedding-based matching flow. Hiring-team collaboration, AI-assisted screening, and verifiable skills remain incomplete. Several existing screens also mix real API data with mock or hardcoded content. Therefore, the current product is still an early recruitment-platform prototype, not yet a production-oriented AI recruiting workspace.

**Recommended order:** stabilize existing flows and data contracts; evaluate and harden semantic matching; introduce organizations and a configurable hiring pipeline; add reviewer collaboration; then add AI screening and verified skill evidence. Treat AI outputs as decision support, never as automatic hiring decisions.

## 2. Current baseline observed

| Area | Current implementation |
|---|---|
| Frontend | React 19/Vite SPA with landing, job exploration, candidate/employer dashboards, applications, ATS pipeline, talent pool, messaging, and salary-related screens. |
| Backend and persistence | FastAPI with MongoDB/Motor. Existing API groups cover authentication, jobs, applications, saved jobs, uploads, admin, and messages. |
| Authentication | Registration/login and JWT-based authorization; candidate, employer, and admin roles. |
| Job lifecycle | Recruiters can create, edit, close, and delete postings. Candidate applications and saved jobs are persisted. |
| Application workflow | Five fixed values (`applied`, `reviewed`, `interviewing`, `accepted`, `rejected`), one `recruiter_notes` field, and a Kanban-style frontend view. |
| Messaging | Conversation/message REST endpoints and a Socket.IO mount/client dependency are present. Verify realtime delivery and authorization end-to-end before relying on it. |
| Matching/search | Job listing still uses text filters. Feature D now adds local FastEmbed scoring and matching endpoints; vector retrieval is calculated in the API process, not through an indexed vector-search service. |
| AI and verification | Gemini-backed profile/job-description helpers are present, but there is no screening report workflow, GitHub/portfolio verification, challenge runner, or evidence-backed skill score. |
| Tests and delivery | Focused tests cover the talent-matching algorithms. Broader workflow tests, production observability, and automated quality gates remain to be established. |

### Immediate implementation risks / discrepancies

1. **Framework mismatch:** the proposal describes Django, while the repository is React + FastAPI + MongoDB. Confirm whether Django is a strict requirement. Unless mandated by a rubric or deployment constraint, retaining FastAPI avoids a costly backend rewrite; update the product brief/architecture documents to match. If Django is mandatory, plan a deliberate migration rather than mixing frameworks ad hoc.
2. **Profile and onboarding contracts:** keep onboarding fields aligned with the backend profile schema; add API tests for fields that drive matching so changes are not silently ignored.
3. **Landing search mismatch:** the landing page stores a location selection but does not apply it to the displayed filtered jobs; submitting navigates to Explore without transferring the selected filters. Search should produce consistent results across both screens.
4. **Demo claims/data:** counts and trust/market claims on the landing and salary screens appear hardcoded or mock-driven. Label demo data clearly or replace it with real aggregates and verified sources before production.
5. **Upload hardening:** resume upload checks filename extensions but does not demonstrate content/MIME validation, a size limit, malware scanning, private access control, or retention/deletion policy.
6. **Production configuration:** the settings module includes a built-in fallback signing secret. Production startup should require a secure secret and validated environment configuration.

## 3. Module-by-module remaining work

### A. Authentication, profiles, organizations, and permissions — **Partial**

**Already present:** account registration/login, JWT authentication, basic user profiles and roles.

**Remaining work**
- Fix the registration/schema mismatch and cover registration, login, profile update, invalid credentials, and role restrictions with automated tests.
- Replace the single employer-as-organization assumption with an organization/workspace model: organization profile, membership, invitations, roles, and job ownership by organization.
- Define recruiter, hiring manager, interviewer, and workspace-admin permissions. Enforce authorization in every API, not only by hiding UI controls.
- Add candidate profile fields needed for matching: work history, education, normalized skills, experience level, location/work preferences, portfolio links, and consent settings.
- Provide account recovery, email verification, session/token lifecycle controls, and safe profile visibility defaults.
- Validate all ownership boundaries (including conversation participants, job access, candidate data, and uploaded files).

**Completion signal:** multiple authorized team members can access the same organization’s requisition while candidates can control what profile data is visible.

### B. Job creation and requisition management — **Partial**

**Already present:** job CRUD and basic fields such as title, description, requirements, category, location, and salary range.

**Remaining work**
- Add structured must-have/nice-to-have skills, seniority, years/level of experience, employment type, work arrangement, interview stages, screening questions, and hiring-team assignment.
- Improve listing search: validated filters, pagination metadata, sorting, escaping/limiting user-supplied regex or replacing it with appropriate indexed search, and consistent search state between landing and Explore.
- Support draft, published, paused, and closed lifecycle states with history and clear candidate-facing application deadlines.
- Add requisition templates and duplicate/clone workflows for small teams.
- Ensure compensation, location, and company verification claims are sourced and displayed accurately.

**Completion signal:** a recruiter can create a structured requisition that can directly power matching, screening, and a configured hiring pipeline.

### C. Candidate applications and status visibility — **Partial**

**Already present:** apply/withdraw, resume URL and cover letter, candidate application list, and a basic stage/status display.

**Remaining work**
- Replace deletion-on-withdraw with a retained withdrawal event/history where appropriate; define data-retention rules.
- Expand the application record to reference its requisition, current pipeline stage, timestamps, assigned reviewers, and evaluation history.
- Add candidate-facing, privacy-safe stage updates and notifications. Do not expose private reviewer notes or internal deliberations.
- Add interview scheduling, reminders, candidate availability, and clear next-step/action-needed states.
- Ensure status transitions are validated and idempotent and do not silently overwrite prior decisions.

**Completion signal:** candidate and recruiter views show the same current stage while each receives only information authorized for their role.

### D. Semantic matching and talent search — **Initial implementation; evaluation and scale work remains**

**Implemented in this increment**
- Added FastEmbed local embeddings using `BAAI/bge-small-en-v1.5`; profile/job vectors are cached with a source-text fingerprint and regenerated when relevant text changes.
- Added candidate-to-job recommendations and recruiter-to-candidate ranking endpoints, with explicit location filters and an optional semantic recruiter query.
- Added a candidate-controlled recruiter-discovery preference (off by default); recruiter search returns only opted-in candidates and omits contact details and resume URLs.
- Added match scores, semantic similarity, skill overlap, and readable reasons to the recruiter and candidate UIs.
- Added focused algorithm/privacy-shape tests and documented model setup.

**Remaining work**
1. Validate and expand normalized profile/job inputs; decide whether secure resume text extraction is needed for the pilot.
2. Build a consented, representative relevance set; compare against the existing keyword/skill baseline and tune thresholds with recruiter feedback.
3. Add source-linked evidence for semantic matches, transferable-skill explanations, and clearer uncertainty/limitations.
4. Add latency, model-load, cache freshness, error-rate, and ranking-quality monitoring; test re-embedding and model-version upgrades.
5. Add pagination and indexed vector retrieval (for example a MongoDB vector-search index or a managed vector service) before the candidate/job pool grows beyond a small pilot.
6. Add additional explicit hard filters such as seniority and work arrangement where the data is reliable and collection is appropriate.
7. Assess ranking quality and subgroup disparities before launch; keep the score as human decision support, never an automatic rejection or hiring decision.

**Important guardrails:** expose the score as decision support; allow human review and correction; avoid inferring protected traits; log model version and ranking inputs; provide a fallback when embeddings are unavailable. Do not use demographic or proxy features to rank people.

**Current limitation:** the first version ranks stored candidate/job vectors in the API process. It is suitable for a small pilot, not a large talent database. Model downloads happen on first use; the frontend surfaces model setup failures instead of silently falling back to keyword matching.

**Completion signal:** both search directions are evaluated on a representative dataset, results show traceable profile/job evidence, retrieval scales through an index, and outages have a monitored fallback.

### E. Hiring team collaboration and configurable pipeline — **Partial UI; backend collaboration not built**

**Already present:** ATS screen displays five fixed columns; recruiters can update one application status and save a single notes string.

**Remaining work**
- Add organization/team membership and per-requisition reviewer assignments.
- Model configurable pipeline stages (name, order, terminal state, SLA/target duration) rather than hardcoding enum values.
- Support structured scorecards with role-specific competencies, rating scales, written evidence, and reviewer identity.
- Store independent reviews and internal notes as append-only records with timestamps; distinguish private team notes from candidate-visible feedback.
- Implement stage transitions with authorization, validation, audit events, and notification hooks.
- Add task assignment, due dates, interview plans, reminders, and activity history.
- Improve the board with drag/drop or explicit transition actions, filters, empty/loading/error states, and concurrency-safe updates.

**Completion signal:** two reviewers can independently submit scorecards, see shared progress, and retain an auditable decision trail without overwriting each other.

### F. AI-assisted screening agent — **Not built**

**Recommended work**
- Let recruiters author structured screening questions and associate them with a requisition; collect candidate responses with consent and clear retention rules.
- Integrate an LLM through a backend service boundary with secrets kept server-side, request limits, timeouts, retries, cost limits, and provider/model observability.
- Generate a bounded report: concise response summary, evidence citations/quotes, rubric-aligned observations, unanswered areas, and uncertainty. Avoid unsupported personality inference or an auto-reject recommendation.
- Store prompt/model version, response source, generated report, reviewer overrides, and regeneration history.
- Provide a recruiter UI to review/edit the insight and report errors; never present a generated summary as verified fact.
- Test hallucinations, prompt injection in submitted resumes/answers, bias, privacy leakage, refusal behavior, and fallback paths before launch.

**Completion signal:** a recruiter can review an attributable, editable insight report grounded in candidate-provided answers, with human approval and safe failure behavior.

### G. Verified skills, portfolio, and micro-tasks — **Not built**

**Recommended work**
- Add candidate-controlled GitHub/portfolio links and explicit authorization for any external account access.
- Start with low-risk evidence: link validation, repository metadata, selected project descriptions, and recruiter-visible provenance; avoid claiming a link alone proves skill.
- Define challenge templates, time limits, supported languages, evaluation rubrics, accessibility accommodations, and candidate disclosure/consent.
- Run code challenges in isolated, resource-limited sandboxes with no access to production credentials, internal networks, or other users’ data. Never execute submitted code on the API host.
- Store submissions, rubric results, reviewer overrides, timestamps, and evidence provenance; let candidates correct/remove outdated evidence.
- Keep evidence-based skill signals separate from the semantic match score and disclose how each signal affects matching.

**Completion signal:** a candidate can present verifiable, permissioned evidence that recruiters can inspect, with clear provenance and a safe evaluation environment.

### H. Resume processing and document security — **Partial**

**Already present:** authenticated upload endpoint accepts PDF/DOC/DOCX by extension and stores files under the backend uploads directory.

**Remaining work**
- Enforce maximum size, content type and file-signature checks; use generated storage keys, private object storage, malware scanning, and access-controlled download endpoints.
- Extract text asynchronously with robust PDF/DOCX parsers; preserve original document and extraction status; handle scanned PDFs/OCR separately.
- Make parsing observable and recoverable (queued, processing, failed, retry) and let candidates review/correct extracted profile data.
- Add retention/deletion, consent, data export, and secure backup policies.
- Keep raw resume data out of prompts/logs unless explicitly needed and appropriately protected.

**Completion signal:** an uploaded document is private, validated, parseable, deletable, and its extracted fields are reviewable by the candidate.

### I. Candidate/recruiter frontend and product consistency — **Partial**

**Already present:** attractive page set for landing, candidate/recruiter dashboards, job browsing, pipeline, messaging, and talent pool.

**Remaining work**
- Connect the landing location control and role/category criteria to real Explore filters and preserve them in navigation/URL state.
- Replace static counts, claims, salary advice, and seeded examples with API-backed data or explicit demo labels.
- Add loading, empty, retry/error, permission-denied, and mobile states consistently.
- Make talent-pool search/filtering server-side and paginated; current interface has a limited API-backed list and client-side filtering.
- Add accessibility checks: keyboard navigation, focus management, semantic labels, screen-reader status updates, and contrast.
- Surface match explanations, scorecards, screening insights, verification evidence, and candidate-visible pipeline milestones in the relevant views.

**Completion signal:** core screens display persisted data, share consistent filters, and are usable on mobile and with keyboard/screen-reader interaction.

### J. Messaging and notifications — **Partial**

**Already present:** REST endpoints and a Socket.IO mount/client package for conversations/messages.

**Remaining work**
- Verify realtime delivery and reconnect behavior; ensure messages cannot be sent/read by non-participants.
- Add notification preferences and in-app/email notifications for stage changes, invitations, assignments, and interview events.
- Add pagination/read-state correctness, rate limiting, abuse reporting, and retention controls.
- Remove mock thread routing and hardcoded unread counts; fetch current conversations/unread totals from the API.

**Completion signal:** users receive accurate, permission-checked messages and workflow notifications without hardcoded UI state.

### K. Analytics, administration, and auditability — **Partial**

**Already present:** basic admin user listing/deletion and aggregate counts; employer dashboards contain hiring summaries.

**Remaining work**
- Add organization-scoped funnel metrics: time in stage, conversion rates, time-to-fill, source effectiveness, and reviewer workload.
- Clearly define metric formulas and ensure dashboards use persisted records rather than client-side mock data.
- Add audit events for access and consequential actions (stage changes, scorecards, exports, AI report generation, deletion).
- Create operational admin controls for model/index health, failed document processing, notification failures, and abuse reports.
- Add CSV export with role-based access and privacy-safe field selection.

**Completion signal:** authorized users can inspect trustworthy, scoped hiring metrics and trace sensitive workflow actions.

### L. Quality, security, and deployment — **Foundation incomplete**

**Remaining work**
- Add backend unit/API tests (including role and ownership boundaries), frontend component/workflow tests, and end-to-end tests for candidate application and recruiter review.
- Add CI for formatting/linting, tests, dependency checks, and production builds.
- Move secrets to deployment secret management; fail startup on missing production secrets; configure production CORS, HTTPS, secure cookies/token handling, rate limits, and request-size limits.
- Add structured logs, metrics, tracing, error reporting, backups, restore drills, and health/readiness checks.
- Define migrations/index management and staging/production configuration. Ensure MongoDB indexes match actual query patterns.
- Document privacy, retention, consent, accessibility, and AI-use policies appropriate to intended markets.

**Completion signal:** repeatable deployment with automated tests, safe configuration, recoverable data, observable services, and documented operational ownership.

## 4. Suggested delivery sequence

### Phase 0 — Stabilize the prototype
- Resolve the Django/FastAPI decision and align documentation.
- Fix registration schema/handler mismatch and landing-search behavior.
- Remove misleading hardcoded marketplace metrics or label demo content.
- Add a minimal test suite for authentication, job posting, applying, and status updates.

### Phase 1 — Reliable recruiting workflow
- Add organizations, team membership, permissions, structured candidate profiles, and secure resume handling.
- Upgrade applications into a configurable, auditable pipeline.
- Add reviewer assignments, structured scorecards, and candidate-safe status notifications.

### Phase 2 — Semantic matching MVP
- Build the normalized profile/job data and embedding/indexing pipeline.
- Add semantic retrieval, hard filters, explanations, evaluation set, and monitoring.
- Launch behind a feature flag and compare recruiter relevance judgments against current search.

### Phase 3 — Screening insights and verified skills
- Add screening questions and evidence-grounded LLM summaries with human review.
- Add portfolio evidence; consider isolated micro-task evaluation only after sandbox/security design is approved.

### Phase 4 — Production readiness and scale
- Complete monitoring, privacy controls, accessibility, reliability/load testing, deployment automation, and operational playbooks.
- Expand analytics and integrations (calendar, email, ATS import/export) based on pilot feedback.

**Dependency note:** Phases 1 and 2 have foundational data-model dependencies; semantic matching should not be built on unstructured mock profiles. AI screening depends on the secure response workflow and privacy policies. Micro-task execution depends on a dedicated sandbox.

## 5. Additional feature backlog

### High value for the stated audience
- Campus placement mode: cohort/department filters, placement-cell coordinator roles, and bulk requisitions.
- Reusable interview kits, question banks, scorecard templates, and structured debriefs.
- Candidate job alerts, saved searches, application reminders, and recruiter response-time indicators.
- Bulk candidate import with duplicate detection, consent tracking, and source attribution.
- Calendar integrations and self-service interview scheduling.
- Job/requisition templates and spreadsheet-friendly CSV import/export.

### Differentiation and trust
- Match feedback controls (“relevant”, “not relevant”, “missing skill”) to improve search quality with consent.
- Bias monitoring and reviewer calibration dashboards based on lawful, aggregated data.
- Candidate data export, profile visibility controls, and transparent AI-use disclosures.
- Evidence freshness/expiry and verified credential issuance.
- Recruiter and employer verification workflows.

### Later-stage integrations
- Email/calendar, HRIS/ATS synchronization, webhooks, and SSO for larger customers.
- Multilingual job/resume support and localized salary information.
- Accessibility accommodations and alternative assessment formats.

## 6. MVP exit criteria

Jobify 2.0 should not be presented as delivering its proposed differentiators until:

1. A recruiter can create a requisition, invite/assign teammates, and move candidates through configurable stages with audit history.
2. Multiple reviewers can submit non-destructive structured feedback and scores.
3. A candidate can apply, see appropriate stage updates, and control profile/resume visibility.
4. Semantic search returns evaluated, explainable matches and has a non-AI fallback.
5. Screening insights cite candidate responses, disclose their AI origin, and require human review.
6. Verified skill evidence has provenance, candidate consent, and safe handling.
7. Critical flows have automated tests, and production configuration does not rely on development secrets or local-only settings.
