# Vendor–Hiring Manager Contract Management Module — Master Checklist

> Production-grade, multi-tenant, AI-agent-powered hiring module. Use this as your build tracker.

---

## 0. Non-Negotiable Ground Rules (read first)

- [ ] This is **NOT a CRUD assignment** — don't treat it like one.
- [ ] Must reflect: clean architecture, multi-role security, real AI agent design (not a bare LLM wrapper), observability, deterministic scoring, performance awareness, transaction integrity.
- [ ] Only **2 personas** required in final system: IT Vendor + Hiring Manager (AI agent is a system component, not a login persona).

---

## 1. 🚫 STRICT FAILURE CONDITIONS — automatic rejection if any are true

Treat this as your "definition of done" anti-checklist. **None of these may be true at submission:**

- [ ] ❌ No LLM tool-calling used
- [ ] ❌ Scoring logic embedded directly in the controller
- [ ] ❌ Resume parsing done purely via regex without agent invocation
- [ ] ❌ No schema validation layer on tool/LLM outputs
- [ ] ❌ No prompt-injection mitigation for resume content
- [ ] ❌ No retry logic on malformed LLM responses
- [ ] ❌ No token usage logging
- [ ] ❌ Calling an LLM once and directly mapping output to DB (no orchestration)
- [ ] ❌ Deterministic-only logic with zero LLM reasoning

---

## 2. Persona 1 — IT Vendor

### User Story (must support)
- [ ] View available contract openings
- [ ] View opening details
- [ ] Upload multiple candidate profiles (PDF, PPTX)
- [ ] Soft delete profiles
- [ ] Securely submit profiles

### RBAC Rules — Role: `IT_VENDOR`
- [ ] Can view openings under their own tenant only
- [ ] Can upload profiles
- [ ] Can view their own uploads only
- [ ] **Cannot** view other vendors' uploads
- [ ] **Cannot** view AI recommendation
- [ ] **Cannot** shortlist/reject

### Mandatory Enforcement (applies to both personas)
- [ ] API-level RBAC (not just UI-level)
- [ ] UI-level route guards
- [ ] Tenant-based query filtering on every query
- [ ] No bypassable endpoints (test by hitting APIs directly, not just via UI)
- [ ] Failure of any rule → automatic rejection

### Backend APIs
- [ ] `GET /api/vendor/openings` — pagination required, tenant filtering mandatory
- [ ] `GET /api/vendor/openings/:id` — must return hiring manager name, experience range, profiles count, uploaded profiles list
- [ ] `POST /api/vendor/openings/:id/profiles/presign` — presigned S3 URLs; **no direct frontend→S3 access**; key format: `<bucket>/<tenantId>/<openingId>/<timestamp>_<filename>`
- [ ] `POST /api/vendor/openings/:id/profiles/upload` — must use a Prisma transaction

### Frontend
- [ ] Route: `/vendor/openings` — table columns: Title, Location, Contract Type, Posted Date, Hiring Manager Name
- [ ] Route: `/vendor/openings/:id` — opening details, upload section, drag-drop, multiple upload, soft delete support, file preview via backend (not direct S3 link), light & dark theme

---

## 3. Persona 2 — Hiring Manager

### User Story (must support)
- [ ] View my openings
- [ ] View submitted profiles
- [ ] See AI recommendation per profile
- [ ] See score + explanation
- [ ] Shortlist or reject candidates

### RBAC Rules — Role: `HIRING_MANAGER`
- [ ] View own openings ✅
- [ ] View submitted profiles ✅
- [ ] Upload profiles ❌ (not allowed)
- [ ] See other manager's openings ❌ (not allowed)
- [ ] Shortlist/Reject ✅ — but ONLY when `opening.hiringManagerId === loggedInUser.id`

### Backend APIs
- [ ] `GET /api/hiring-manager/openings` — own openings only
- [ ] `GET /api/hiring-manager/openings/:id/profiles` — must include recommendation badge, score, confidence, explanation, latency
- [ ] `POST /api/hiring-manager/profiles/:id/shortlist`
- [ ] `POST /api/hiring-manager/profiles/:id/reject`

### Frontend
- [ ] Route: `/hiring-manager/openings`
- [ ] Route: `/hiring-manager/openings/:id`
- [ ] Each profile card shows: file name, upload date, status badge (🟢 Recommended / 🟡 Borderline / 🔴 Not Recommended), score %, confidence %, explanation, processing time, Shortlist button, Reject button
- [ ] Dark mode support
- [ ] Responsive layout
- [ ] Table virtualization for >50 records
- [ ] Skeleton loaders
- [ ] Error boundaries

---

## 4. Database Schema (Prisma)

- [ ] `Opening` model — fields: id, tenantId, title, description, location, contractType, hiringManagerId, experienceMin, experienceMax, postedDate, expectedCompletionDate, actionDate, status (enum), tenant relation, hiringProfiles relation, `@@index([tenantId])`
- [ ] `hiringProfile` model — fields: id, openingId, s3Key (unique), uploadedBy, submittedAt, status (enum), shortlistedBy/At, rejectedBy/At, AI fields (recommended, recommendationScore, recommendationReason, recommendationLatencyMs, recommendationVersion, recommendationConfidence, recommendedAt), isDeleted, opening relation, `@@index([openingId])`, `@@index([recommended])`
- [ ] `OpeningStatus` enum: OPEN, CLOSED, ON_HOLD
- [ ] `ProfileStatus` enum: SUBMITTED, SHORTLISTED, REJECTED

## 5. Seeding

- [ ] Tenant: `"Bruce Wayne Corp"`
- [ ] At least 12 openings
- [ ] Openings must vary: different roles, experience ranges, contract types
- [ ] All seed data belongs to the **same tenant** — no cross-tenant leakage in seed either

---

## 6. 🤖 AI Recommendation Agent (the heart of the assignment)

### Hard requirement
- [ ] Must be a **real LLM-based agent with tool-calling** (Gemini/Groq free-tier models acceptable) — not a single prompt→DB mapping.

### Agent must:
- [ ] Use an LLM that supports function/tool calling
- [ ] Dynamically decide when to invoke: Resume Parsing Tool, Feature Extraction Tool, Skill Normalization Tool
- [ ] Use structured output schema validation
- [ ] Prevent prompt injection from resume content
- [ ] Implement retry logic for malformed outputs
- [ ] Maintain internal reasoning state
- [ ] Log token usage and latency
- [ ] Persist intermediate reasoning metadata

### Required layered architecture (strict separation)
```
Controller (no business logic)
   ↓
Recommendation Service
   ↓
Agent Orchestrator
   ↓
LLM Core (tool-calling enabled)
   ↓
Tool Registry:
   - Resume Parsing Tool
   - Feature Extraction Tool
   - Skill Normalization Tool
   - Deterministic Matching Engine
   - Scoring Engine
   ↓
Schema Validator
   ↓
Decision Policy
   ↓
Persist Result
```
- [ ] Controller contains **no** business logic
- [ ] Agent dynamically chooses tools (not hardcoded sequence)
- [ ] Deterministic scoring engine is invoked **as a tool**, never inline
- [ ] All tool outputs validated before persistence
- [ ] LLM never reads raw DB models directly

### Resume Parsing Tool
- [ ] Implemented as a callable tool (agent decides when to call it)
- [ ] Retrieves file securely from S3 (backend only)
- [ ] Supports PDF and PPTX
- [ ] Extracts structured schema: `experienceYears, skills[], normalizedSkills[], location, education[], keywords[]`
- [ ] Resume content is **sanitized** before entering any LLM system prompt (prompt-injection mitigation mandatory)

### Feature Vector (tool output passed to scoring)
- [ ] `{ experienceYears, skills[], location, skillMatchScore, experienceMatchScore, locationMatchScore }`

### Matching & Scoring Engine (deterministic, invoked as a tool — never in controller)
- [ ] Experience logic: `< min → 0`, `within range → 1`, `above max → 0.8`
- [ ] Skill match: `overlap / requiredSkills`
- [ ] Location match: `Remote → 1`, `Onsite mismatch → 0.5`, `Exact match → 1`
- [ ] **Final score formula (exact, mandatory):**
  ```
  FinalScore = (0.5 * skillMatchScore) + (0.3 * experienceMatchScore) + (0.2 * locationMatchScore)
  ```
- [ ] Scoring tool returns: `{ skillMatchScore, experienceMatchScore, locationMatchScore, finalScore }`
- [ ] LLM must **never** calculate the score itself — scoring stays deterministic/outside LLM for explainability

### Decision thresholds
- [ ] `score ≥ 0.75` → Recommended
- [ ] `0.5 ≤ score < 0.75` → Borderline
- [ ] `score < 0.5` → Not Recommended

### Agent output format (exact shape)
```json
{
  "recommended": true,
  "score": 0.82,
  "confidence": 0.91,
  "reason": "Strong skill match (80%), experience within range."
}
```

### Trigger
- [ ] Recommendation runs **automatically** when a profile is SUBMITTED by IT_VENDOR

---

## 7. ⏱️ Performance Constraints (STRICT)

- [ ] Max processing time per profile: **1500ms**
- [ ] P95 latency across the system: **< 2000ms**
- [ ] No blocking API call exceeding 2 seconds
- [ ] Prefer async execution (e.g., queue/background job for recommendation)
- [ ] UI must never freeze while agent runs
- [ ] Latency value must be stored in DB (`recommendationLatencyMs`)

---

## 8. Observability

- [ ] Log: start time, parsing time, matching time, final score, errors
- [ ] Logs must be **structured JSON only** (no plain text console logs)

---

## 9. ACID & Transactions

- [ ] All DB writes wrapped in Prisma transactions
- [ ] No partial recommendation writes (all-or-nothing persistence)
- [ ] Idempotent re-run support (re-running recommendation on same profile doesn't corrupt state)

---

## 10. Testing Requirements

### Unit tests
- [ ] Experience boundary tests (below min, in range, above max)
- [ ] Skill overlap accuracy
- [ ] Score formula correctness (verify exact weighted formula)
- [ ] Location logic (remote / onsite mismatch / exact match)
- [ ] Unauthorized access tests (wrong role hitting an endpoint)
- [ ] Tenant leakage tests (tenant A can't see tenant B's data)

### Integration tests
- [ ] Full flow: Upload → Submit → Recommend → Shortlist

### Performance test
- [ ] Simulate 100 profiles
- [ ] Verify P95 < 2000ms

---

## 11. Final System Expectations (big-picture sign-off)

- [ ] Supports both personas fully
- [ ] Strict RBAC enforced at API + UI + query level
- [ ] Tenant isolation maintained everywhere (including seed data, uploads, queries)
- [ ] S3 file handling is secure (presigned URLs, backend-mediated preview, no direct frontend access)
- [ ] AI agent is genuinely deterministic-for-scoring + LLM-for-reasoning (hybrid, not one or the other)
- [ ] Performance SLAs met (1500ms/profile, P95 < 2000ms)
- [ ] Production-grade code organization (clean architecture layers)
- [ ] Fully testable (unit + integration + performance)
- [ ] Explainable (every score has a reason + breakdown, not a black box)

---

## 12. What You're Being Evaluated On

- [ ] Architecture maturity
- [ ] Backend design discipline
- [ ] AI agent reasoning (real orchestration, not a wrapper)
- [ ] Deterministic scoring correctness
- [ ] Security awareness (RBAC, tenant isolation, injection prevention)
- [ ] Multi-tenant thinking
- [ ] Performance awareness
- [ ] Clean separation of concerns
