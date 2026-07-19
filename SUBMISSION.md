# 📦 Submission — Vendor–Hiring Manager Contract Management Module (Round 1)

This repo contains the completed Round 1 task: a multi-tenant contract-hiring module with two RBAC personas (IT Vendor, Hiring Manager) and an **LLM tool-calling AI recommendation agent**, built additively on the provided Zelosify codebase.

## Start here

| If you want to… | Read |
|---|---|
| Understand the whole project in 10 minutes | [Documentation/00-MASTER-OVERVIEW.md](Documentation/00-MASTER-OVERVIEW.md) |
| See every checklist requirement mapped to its implementation | [Documentation/REQUIREMENTS_TRACEABILITY.md](Documentation/REQUIREMENTS_TRACEABILITY.md) |
| Deep technical architecture (agent pipeline, security model) | [Documentation/ARCHITECTURE.md](Documentation/ARCHITECTURE.md) |
| Plain-English + file-level explanation of everything | [Documentation/EXPLANATION-GUIDE.md](Documentation/EXPLANATION-GUIDE.md) |
| Every file created/modified, by phase | [Documentation/BUILD-MANIFEST.md](Documentation/BUILD-MANIFEST.md) |
| The reasoning behind each design decision (14 docs) | [Documentation/README.md](Documentation/README.md) |

## Quick facts

- **AI agent**: Groq `llama-3.3-70b-versatile` with real tool-calling — the model dynamically invokes Resume Parsing / Skill Normalization / Feature Extraction / **Deterministic Scoring** tools; ajv-validated outputs; malformed-response retries; token + latency logging; reasoning trace persisted. The score is **never** computed by the LLM (exact formula `0.5·skill + 0.3·exp + 0.2·loc`).
- **Security**: API-level RBAC (DB-role), tenant scoping on every query (fail-closed), ownership checks, cross-tenant → 404, AI fields structurally absent from vendor responses, prompt-injection defense verified against a live adversarial resume.
- **Tests**: **79 passing** (`npx vitest run` in `Zelosify-Backend/Server`) — unit, security, integration (full Upload→Recommend→Shortlist flow), performance (100 profiles, P95 < 2000 ms). `tsc --noEmit` clean; frontend `next build` compiles all routes.
- **Only 5 existing files modified** — everything else is additive, honoring "don't modify existing modules."

## Run it

```bash
# 1. Infrastructure (from Zelosify-Backend/Server)
docker compose up -d                  # Postgres 16 (pinned via override) + Keycloak

# 2. Backend
cd Zelosify-Backend/Server
cp .env.example .env                  # fill in values (see setup guide + Documentation/14)
npm install
npm run prisma:generate && npx prisma migrate dev && npx prisma db seed
npm run dev                           # :5000

# 3. Frontend
cd ../../Zelosify-Frontend
echo NEXT_PUBLIC_BACKEND_URL=http://localhost:5000/api/v1 > .env
npm install && npm run dev            # :5173

# 4. Tests
cd ../Zelosify-Backend/Server && npx vitest run   # 79 passing
```

**Environment prerequisites** (not code — see [Documentation/00-MASTER-OVERVIEW.md § 10](Documentation/00-MASTER-OVERVIEW.md)): Keycloak realm/roles per the provided setup guide, users registered via `/api/v1/auth/register`, a free `GROQ_API_KEY`, and valid AWS S3 credentials (the ones in the task PDF are deactivated — 5-minute how-to in [Documentation/14-aws-credentials-blocker.md](Documentation/14-aws-credentials-blocker.md)).
