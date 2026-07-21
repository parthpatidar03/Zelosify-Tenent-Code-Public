# Zelosify — Vendor–Hiring Manager Contract Management Module

A multi-tenant recruiting pipeline where IT vendors submit candidate resumes against
open contract roles, and an AI agent — built on real LLM tool-calling, not a
prompt-to-database shortcut — scores each candidate against the job's requirements
before a hiring manager reviews and shortlists them.

This repository contains the full-stack implementation: a Node.js/Express/TypeScript
backend and a Next.js/React frontend, sharing one PostgreSQL database and one
Keycloak realm for authentication.

---

## Contents

- `Zelosify-Backend/Server` — Express + TypeScript API, Prisma ORM, Groq-backed LLM
  agent, Keycloak-based auth, Vitest test suite
- `Zelosify-Frontend` — Next.js (App Router) + Redux Toolkit + shadcn/ui frontend

---

## Tech stack

| Layer | Choice |
|---|---|
| Backend runtime | Node.js, Express, TypeScript |
| Database / ORM | PostgreSQL, Prisma 6 |
| Auth | Keycloak (OIDC), JWT sessions, TOTP-based 2FA |
| LLM provider | Groq (`llama-3.3-70b-versatile`), OpenAI-style tool-calling |
| Schema validation | ajv (JSON Schema) |
| File storage | AWS S3 (backend-mediated, never a direct client→S3 path) |
| Frontend framework | Next.js 15 (App Router), React 19 |
| State | Redux Toolkit, `react-redux` |
| UI | shadcn/ui (`new-york` style), Tailwind CSS, `next-themes` (dark mode) |
| Table virtualization | `@tanstack/react-virtual` (activates above 50 rows) |
| File upload UX | `react-dropzone` |
| Testing | Vitest (backend), 79 tests across unit/integration/security/performance |

---

## Architecture

```
Frontend (Next.js)
   │  axios + cookies (JWT)
   ▼
Express Router
   │  authenticateUser → requireRole(ROLE) → tenantScope()
   ▼
Controller (thin — zero business logic)
   │
   ▼
Orchestrator (agent loop)
   │  1. Resume Parsing Tool  → raw text from S3
   │  2. LLM (tool-calling)   → structures text into {experienceYears, skills, location, ...}
   │  3. Skill Normalization Tool
   │  4. Scoring Engine (pure, deterministic function — never the LLM)
   │  5. Schema Validator (ajv) on every tool + final output
   │  6. Decision Policy → Recommended / Borderline / Not Recommended
   │  7. LLM generates a plain-English explanation over the deterministic numbers
   ▼
Prisma transaction → PostgreSQL (all recommendation fields written atomically)
```

The one rule the whole design protects: **the LLM never computes the match score.**
It extracts structured data from unstructured resume text via tool calls, and later
writes a natural-language explanation — but the actual number is pure arithmetic,
computed by a standalone, independently-testable function
(`src/services/recommendation/tools/scoringEngine.ts`), invoked as a tool the
orchestrator calls, never inlined into a controller.

### Scoring formula (exact, deterministic)

```
skillMatchScore      = overlap(candidateSkills, requiredSkills) / requiredSkills.length
experienceMatchScore = 0   if years < experienceMin
                      = 1   if experienceMin ≤ years ≤ experienceMax (or experienceMax is null)
                      = 0.8 if years > experienceMax
locationMatchScore   = 1   if opening.location is "Remote" (case-insensitive)
                      = 1   if candidate location exactly matches opening location
                      = 0.5 otherwise

finalScore = 0.5 × skillMatchScore + 0.3 × experienceMatchScore + 0.2 × locationMatchScore

recommended = finalScore ≥ 0.75  → "Recommended"
            = 0.5–0.74           → "Borderline"
            = < 0.5              → "Not Recommended"
```

---

## Data model (Prisma / PostgreSQL)

| Model | Purpose |
|---|---|
| `Tenants` | Top-level tenant boundary — every `User` and `Opening` belongs to exactly one |
| `User` | Both personas (`IT_VENDOR`, `HIRING_MANAGER`) plus other pre-existing roles; Keycloak-backed, TOTP secret stored per-user |
| `Opening` | A contract role: title, location, contract type, experience range, `requiredSkills[]`, owning hiring manager, tenant |
| `HiringProfile` | One vendor-submitted resume against one `Opening`: S3 key, status (`SUBMITTED`/`SHORTLISTED`/`REJECTED`), soft-delete flag, and every AI recommendation field (`recommended`, `recommendationScore`, `recommendationConfidence`, `recommendationReason`, `recommendationLatencyMs`, `recommendationTrace`) |

Key design choices baked into the schema:
- `Opening.requiredSkills String[]` — nothing else in the schema captures what the
  skill-match formula compares against; without it, scoring has no target.
- `HiringProfile.recommendationTrace Json?` — persists the full reasoning trace
  (tool calls made, token usage, score breakdown) for auditability, not just the
  final number.
- `HiringProfile.isDeleted Boolean` — soft delete. A vendor "deleting" a profile
  never runs a real `DELETE`; it flips this flag, and every read path
  (`getOpeningDetailImpl`, `previewProfileImpl`, the hiring-manager profile list)
  explicitly filters `isDeleted: false`. This preserves the audit trail (a
  profile that was already scored/shortlisted keeps its history) and avoids any
  foreign-key/cascade risk from a hard delete.
- `@@index([tenantId])` on `User` and `Opening`, `@@index([openingId])` and
  `@@index([recommended])` on `HiringProfile` — every hot query path is tenant- or
  opening-scoped, so these are the actual query patterns, not speculative indexes.

---

## Requirements → implementation map

Each requirement below links to the file(s) that satisfy it and how it's verified.

### Two personas, strict RBAC

| Requirement | Where | Verified by |
|---|---|---|
| `IT_VENDOR`: view openings, upload resumes, view own uploads, never see AI data | `src/routers/vendor/openingsRoutes.ts`, `src/controllers/vendor/openings/*` | `tests/unit/security/unauthorizedAccess.test.ts` |
| `HIRING_MANAGER`: view own openings, view candidates + AI scores, shortlist/reject | `src/routers/hiring/openingsRoutes.ts`, `src/controllers/hiring/openings/*` | same |
| Every route: `authenticateUser` → `requireRole(ROLE)` → tenant-scoped query | `src/middlewares/auth/*`, `src/utils/RBAC/tenantScope.ts` | `unauthorizedAccess.test.ts`, `tenantLeakage.test.ts` |
| Cross-tenant access returns 404, never 403 (never confirms a resource exists) | `resolveTenantOpening.ts`, `loadOwnedProfile.ts` | `tenantLeakage.test.ts` |
| Vendor responses never include `recommended*` fields (key absent, not null) | `getOpeningDetailImpl.ts` — explicit Prisma `select` | inspected directly in tests |

### Secure file handling

| Requirement | Where |
|---|---|
| No direct browser → S3 upload | `filePresignService.ts` issues an **encrypted token**, not a raw presigned URL; actual bytes go browser → backend → S3 (`uploadProfilesImpl.ts`) |
| Per-file independent transactions (partial upload never blocks the batch) | `uploadProfilesImpl.ts` — each file validated + persisted in its own `prisma.$transaction` |
| Backend-mediated file preview (never a raw S3 link handed to the client) | `previewProfileImpl.ts` streams the object through the server |

### AI recommendation agent

| Requirement | Where |
|---|---|
| Real LLM tool-calling loop (not one prompt → DB) | `src/services/recommendation/orchestrator.ts` |
| Resume parsing tool (PDF + PPTX → raw text) | `tools/resumeParsingTool.ts` (`pdf-extraction`, `node-pptx-parser`) |
| Deterministic scoring, invoked as a tool, never inline | `tools/scoringEngine.ts` + `tools/matchingEngine.ts` |
| Schema validation on every tool/LLM output | `schemaValidator.ts` (ajv) |
| Prompt-injection mitigation | sanitization pass in the LLM core before resume text ever enters a prompt |
| Retry on malformed LLM output (bounded, not infinite) | orchestrator retry loop, capped at 2 attempts |
| Token usage + latency logged per call, structured JSON | `logger.ts` |
| Full reasoning trace persisted, not just the final score | `HiringProfile.recommendationTrace` |
| Async, fire-and-forget trigger — upload never blocks on scoring | `recommendationService.triggerRecommendation()` called post-transaction, never awaited |

### Performance

| Requirement | Where |
|---|---|
| P95 recommendation latency < 2000ms | `tests/unit/performance/throughput.test.ts` — 100 simulated profiles |
| Upload response returns before AI scoring completes | fire-and-forget trigger (see above) |

### Testing (79 tests, `Zelosify-Backend/Server/tests`)

- `unit/recommendation/` — scoring engine boundary cases, schema validation, skill normalization, full orchestrator flow
- `unit/security/` — unauthorized role access (403), cross-tenant leakage (404)
- `unit/rbac/` — role middleware
- `unit/integration/fullFlow.test.ts` — real Upload → Submit → Recommend → Shortlist through actual production code, mocking only genuine external I/O (S3 network, Groq network, Prisma)
- `unit/performance/throughput.test.ts` — 100-profile P95 latency assertion

Run them:
```bash
cd Zelosify-Backend/Server
npx vitest run
```

---

## Frontend

| Requirement | Where |
|---|---|
| Vendor: openings list, opening detail, drag-and-drop multi-file upload | `src/app/(UserDashBoard)/vendor/openings/` |
| Hiring Manager: openings list, candidate review, shortlist/reject | `src/app/(UserDashBoard)/hiring-manager/openings/` |
| Redux slice + hook pattern per role | `src/redux/features/VendorOpenings/`, `src/redux/features/HiringManagerOpenings/` |
| Table virtualization above 50 rows | `src/components/ContractModule/VirtualizedProfileList.jsx` |
| Dark mode | `next-themes`, wired at root via `AllProvider.jsx` |
| Role-based route guards | `src/middleware.js` — redirects based on JWT role claim |

---

## Running locally

1. **Docker stack** (Postgres + Keycloak): from `Zelosify-Backend/Server`, `docker compose up`
2. **Keycloak**: create realm `Zelosify`, client `dynamic-client` (confidential, direct access grants + service account roles enabled), realm roles `IT_VENDOR` / `HIRING_MANAGER` / `BUSINESS_USER` / `VENDOR_MANAGER`
3. **Backend**: `.env` per `.env.example`, then `npm install && npm run prisma:generate && npm run prisma:migrate && npm run dev` (port 5000)
4. **Frontend**: `.env` with `NEXT_PUBLIC_BACKEND_URL=http://localhost:5000/api/v1`, then `npm ci && npm run dev` (port 5173)
5. **Seed data**: `npx prisma db seed` — creates one tenant, 12 openings, varied roles/experience/location
6. **Create a user**: registration only works via the API (`POST /api/v1/auth/register`, see `SUBMISSION.md`) — there is no functional signup screen in the frontend for this flow

---

## What's deliberately out of scope

- **Creating openings via UI/API** — the spec assumes openings pre-exist; there is no
  "create job posting" endpoint or screen. Openings are provisioned directly (seed
  script or an authorized DB operation).
- **A polished generic auth UI** — the pre-existing `/register` and `/login` screens
  are part of the base application scaffold, not this module; the intended
  registration path is the API directly.
