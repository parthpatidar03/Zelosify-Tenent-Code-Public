# SkillSync AI

A multi-tenant SaaS platform where staffing vendors submit candidates against a hiring
manager's open contract roles, and an async scoring pipeline extracts structured data
from each resume and computes a deterministic, explainable match score in real time.

Built as a self-contained portfolio project: full TypeScript backend (Express + Prisma +
PostgreSQL + Socket.io), a React frontend with a custom animated visualization, RBAC +
multi-tenant data isolation, a real async job pipeline, and a containerized deployment —
all runnable with one command and no external API keys.

---

## The idea, in one paragraph

A vendor pastes a candidate's resume text against an opening. The submission returns
immediately (`202 Accepted`) while a pipeline runs in the background: **parse → extract
skills/experience/location → score → done**. Every stage change is pushed to the
browser over a WebSocket the moment it happens, so the hiring manager watches the
candidate's match score animate in live — a skill/experience/location breakdown, a
weighted final score, and a Recommended / Borderline / Not Recommended verdict — instead
of polling or refreshing.

---

## Why it's built this way (talking points)

**The score is arithmetic, not a black box.** `scoreCandidate()`
(`backend/src/modules/scoring/scoringEngine.ts`) is a pure function: given the same
inputs it always returns the same score, and it's covered by 17 boundary-case unit
tests (below/at/above experience thresholds, remote vs. exact vs. mismatched location,
zero-required-skills edge case, etc). Nothing about *why* a candidate scored 0.65 is
hidden — the formula and its weights are shown right next to the bars in the UI.

```
skillMatchScore      = |matched required skills| / |required skills|
experienceMatchScore = 0    if years < min
                      = 1   if min <= years <= max (or max is unset)
                      = 0.8 if years > max
locationMatchScore   = 1    if opening is Remote, or candidate location matches exactly
                      = 0.5 otherwise
finalScore = 0.5 * skill + 0.3 * experience + 0.2 * location
```

**Extraction is rule-based on purpose, not by accident.** A production version of this
would use an LLM tool call to turn resume text into structured fields. This version uses
a deterministic skill-alias dictionary + regex (`backend/src/modules/scoring/extraction.ts`)
instead — same pipeline shape, same stage boundary, but it needs no API key, no network
call, and no per-request cost, which is what makes the whole thing runnable offline in
one `docker compose up`. Swapping in a real LLM call later is a single function behind
the same interface, not a rewrite — that trade-off (and where it stops being the right
call, once resumes get messier than plain text) is worth discussing.

**The upload path never blocks on scoring.** `submitCandidate()` inserts the row and
returns; `runPipeline()` is invoked without `await` (`void runPipeline(...)`), and every
stage transition both writes to Postgres and emits a Socket.io event. This is the same
fire-and-forget shape you'd use for a real queue (BullMQ/SQS) — at this scale an
in-process async function is the right-sized tool; a real queue is the next step once
you need retries, backpressure, or multiple workers.

**Tenant isolation is structural, not a filter you can forget.** Every query that
touches `Opening` or `Candidate` is scoped by `tenantId` at the Prisma call site, and a
cross-tenant lookup returns `404`, never `403` — a 403 confirms the resource exists,
a 404 doesn't. A vendor's own candidate list uses an explicit Prisma `select` that
structurally omits every AI/score field, so there's no "leaked in this one response"
possibility. See `tests/integration/api.test.ts` for the tests that pin this behavior
down (tenant leakage, RBAC 403s, and the vendor-can't-see-scores assertion).

---

## Architecture

```
┌────────────┐   REST (JWT)   ┌──────────────────┐   Prisma   ┌─────────────┐
│   React    │◄──────────────►│  Express API      │◄──────────►│ PostgreSQL  │
│  frontend  │                │  (RBAC + tenant   │            │             │
│  (Vite)    │   WebSocket    │   scoping middle- │            └─────────────┘
│            │◄───────────────│   ware on every   │
└────────────┘  pipeline:     │   route)          │
                update events │                   │
                               │  submitCandidate()│
                               │   -> 202 response │
                               │   -> void runPipeline() (fire-and-forget)
                               │        │
                               │        ▼
                               │  PARSING → EXTRACTING → SCORING → DONE
                               │  (each stage: write to DB + emit socket event)
                               └──────────────────┘
```

- **`backend/src/modules/auth`** — register/login, bcrypt password hashing, JWT issuance
- **`backend/src/middleware/auth.ts`** — `authenticate` + `requireRole()` middleware
- **`backend/src/modules/openings`** — tenant-scoped CRUD for contract openings
- **`backend/src/modules/candidates`** — submission, RBAC-shaped listing, status updates
- **`backend/src/modules/candidates/pipeline.ts`** — the async scoring pipeline
- **`backend/src/modules/scoring`** — the pure scoring engine + extraction logic
- **`backend/src/realtime/socket.ts`** — JWT-authenticated Socket.io, tenant-scoped rooms
- **`frontend/src/components/AnimatedScoreBreakdown.tsx`** — the animated gauge + bars
- **`frontend/src/components/PipelineStepper.tsx`** — the live QUEUED→DONE progress UI

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js, Express, TypeScript (strict) | |
| ORM / DB | Prisma 6, PostgreSQL 16 | Migrations as code, type-safe queries |
| Auth | JWT (jsonwebtoken) + bcrypt | Self-contained, no external IdP dependency for a demo |
| Realtime | Socket.io, JWT-authenticated handshake, tenant-scoped rooms | Live pipeline updates without polling |
| Validation | Zod | Schema validation on every request body |
| Security | helmet, express-rate-limit, cors | Baseline hardening |
| Testing | Vitest + Supertest | 38 tests: pure-function units + real-DB integration |
| Frontend | React 19, TypeScript, Vite | |
| Styling | Tailwind CSS v4 | |
| Routing / state | React Router, React Context | No global state library needed at this scope |
| Containerization | Docker (multi-stage builds), Docker Compose | Postgres + backend + frontend (nginx) in one command |
| CI | GitHub Actions | typecheck + test + build for both apps, plus a Docker build gate |

---

## Running it

### Option A — Docker Compose (one command)

```bash
cd skillsync-ai
docker compose up --build
# first run only: seed demo data
docker compose exec backend npm run seed
```

Frontend: http://localhost:8080 · Backend: http://localhost:4000

### Option B — local dev (hot reload)

```bash
# 1. Postgres (or use docker compose up postgres)
createdb skillsync

# 2. Backend
cd backend
cp .env.example .env   # edit DATABASE_URL if needed
npm install
npx prisma migrate dev
npm run seed
npm run dev             # :4000

# 3. Frontend
cd ../frontend
cp .env.example .env
npm install
npm run dev              # :5173
```

Demo accounts (created by `npm run seed`):

| Role | Email | Password |
|---|---|---|
| Hiring Manager | `manager@acme.demo` | `password123` |
| Vendor | `vendor@acme.demo` | `password123` |

Log in as the vendor, open a role, click **"Use sample resume"**, submit — then watch
the pipeline run live if you have the hiring-manager account open in another tab.

---

## Testing

```bash
cd backend
npm test        # 38 tests: scoring engine, extraction, RBAC middleware, full integration
```

The integration suite (`tests/integration/api.test.ts`) runs against a real PostgreSQL
database (not mocks) and exercises the full stack: registration creates a tenant,
RBAC blocks the wrong role, cross-tenant access 404s, and a full submit → async pipeline
→ scored → shortlisted flow, asserting the vendor's own view of that same candidate
never contains a score field.

---

## What I'd do differently at real scale

- Swap the rule-based extraction for an LLM tool call, behind the same stage interface
- Move the fire-and-forget pipeline to a real queue (BullMQ + Redis) for retries and
  multiple workers
- Store resumes in object storage (S3) instead of as a text column, mediated through
  the backend rather than a direct client upload
- Replace hand-rolled JWT auth with a managed IdP (Keycloak/Auth0) for SSO and MFA
