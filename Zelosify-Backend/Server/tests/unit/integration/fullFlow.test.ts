import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Integration test (checklist section 10): Upload -> Submit -> Recommend -> Shortlist.
 *
 * Only genuine external I/O is mocked: the database (Prisma), the S3 network PUT
 * (axios), and the Groq LLM network call. Everything else — token encryption/
 * decryption, the upload controller, the agent orchestrator, the deterministic
 * scoring engine, the decision policy, and the shortlist controller — runs for
 * real, so this test exercises the actual production code path end to end.
 *
 * A single in-memory "database" object is shared across all three phases, so the
 * profile id created by the upload step is the same id the orchestrator scores
 * and the shortlist step updates — proving the phases are genuinely linked, not
 * independently stubbed.
 */

process.env.ENCRYPTION_ALGORITHM = "aes-256-gcm";
process.env.ENCRYPTION_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef".slice(0, 64); // 32 bytes hex (64 chars)
process.env.GROQ_API_KEY = "test-key";

const OPENING = {
  id: "opening-1",
  tenantId: "tenant-A",
  title: "Frontend Developer",
  description: "Build UIs",
  location: "Remote",
  contractType: "CONTRACT",
  hiringManagerId: "manager-A",
  experienceMin: 2,
  experienceMax: 5,
  requiredSkills: ["react", "typescript"],
};

// In-memory profile store, keyed by numeric id.
const profiles = new Map<number, any>();
let nextId = 1;

vi.mock("@/config/prisma/prisma.js", () => ({
  default: {
    opening: {
      findFirst: vi.fn(async ({ where }: any) =>
        where.id === OPENING.id && where.tenantId === OPENING.tenantId
          ? OPENING
          : null
      ),
    },
    hiringProfile: {
      findUnique: vi.fn(async ({ where }: any) => {
        const p = profiles.get(where.id);
        return p ? { ...p, opening: OPENING } : null;
      }),
    },
    $transaction: vi.fn(async (fn: any) =>
      fn({
        hiringProfile: {
          create: vi.fn(async ({ data }: any) => {
            const id = nextId++;
            const row = { id, ...data };
            profiles.set(id, row);
            return row;
          }),
          update: vi.fn(async ({ where, data }: any) => {
            const existing = profiles.get(where.id);
            const updated = { ...existing, ...data };
            profiles.set(where.id, updated);
            return updated;
          }),
        },
      })
    ),
  },
}));

// S3 PUT is real network I/O — mock it, but let real encryption/decryption run.
vi.mock("axios", () => ({
  default: { put: vi.fn().mockResolvedValue({ status: 200 }) },
}));

// Resume text extraction touches S3 GetObject — mock at this boundary, same as
// the orchestrator unit tests, so the LLM sees deterministic resume text.
vi.mock("@/services/recommendation/tools/resumeParsingTool.js", () => ({
  resumeParsingTool: vi.fn().mockResolvedValue({
    rawText: "Jane Dev. 4 years experience. Skills: React, TypeScript. Remote.",
    sourceFormat: "pdf",
    extractionSucceeded: true,
  }),
}));

// uploadProfilesImpl fires the real recommendation trigger via a fire-and-forget
// dynamic import. This test drives the orchestrator explicitly instead (Phase 2
// below) for a controllable, assertable sequence — so neutralize that background
// trigger to avoid a race against the explicit call.
vi.mock("@/services/recommendation/recommendationService.js", () => ({
  recommendationService: { triggerRecommendation: vi.fn() },
}));

const chatCreateMock = vi.fn();
vi.mock("groq-sdk", () => {
  class FakeGroq {
    chat = { completions: { create: (...args: unknown[]) => chatCreateMock(...args) } };
  }
  return { default: FakeGroq };
});

function toolCallMessage(name: string, args: Record<string, unknown>) {
  return {
    role: "assistant",
    content: null,
    tool_calls: [
      { id: "call_1", type: "function", function: { name, arguments: JSON.stringify(args) } },
    ],
  };
}

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

beforeEach(() => {
  vi.clearAllMocks();
  profiles.clear();
  nextId = 1;
});

describe("Integration: Upload -> Submit -> Recommend -> Shortlist", () => {
  it("carries one profile through the full lifecycle with the real production code path", async () => {
    const { encrypt } = await import("@/utils/encryption/encryption.js");
    const { uploadProfilesImpl } = await import(
      "@/controllers/vendor/openings/uploadProfilesImpl.js"
    );
    const { orchestrator } = await import("@/services/recommendation/orchestrator.js");
    const { shortlistProfile } = await import(
      "@/controllers/hiring/openings/shortlistProfile.js"
    );

    // ---- Phase 1: Upload (real token encryption, real controller logic) ----
    const s3Key = `${OPENING.tenantId}/${OPENING.id}/12345_resume.pdf`;
    const token = encrypt(
      JSON.stringify({
        key: s3Key,
        url: "https://s3.example.com/presigned-put",
        filename: "resume.pdf",
        tenantId: OPENING.tenantId,
        expiresAt: Date.now() + 60_000,
      })
    );

    const uploadReq = {
      params: { id: OPENING.id },
      user: {
        id: "vendor-A",
        role: "IT_VENDOR",
        tenant: { tenantId: OPENING.tenantId },
      },
      files: [
        {
          originalname: "resume.pdf",
          mimetype: "application/pdf",
          buffer: Buffer.from("%PDF-1.4 fake resume bytes"),
        },
      ],
      body: {
        tokens: JSON.stringify([{ filename: "resume.pdf", token }]),
      },
    } as any;
    const uploadRes = mockRes();

    await uploadProfilesImpl(uploadReq, uploadRes);

    expect(uploadRes.status).toHaveBeenCalledWith(200);
    const uploadBody = uploadRes.json.mock.calls[0][0];
    expect(uploadBody.data.succeeded).toHaveLength(1);
    expect(uploadBody.data.failed).toHaveLength(0);

    const profileId = uploadBody.data.succeeded[0].profileId;
    const stored = profiles.get(profileId);
    expect(stored.status).toBe("SUBMITTED");
    expect(stored.s3Key).toBe(s3Key);

    // ---- Phase 2: Recommend (real orchestrator, real deterministic scoring) ----
    chatCreateMock
      .mockResolvedValueOnce({
        choices: [
          {
            message: toolCallMessage("compute_match_scores", {
              experienceYears: 4,
              normalizedSkills: ["react", "typescript"],
              location: "Remote",
            }),
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              role: "assistant",
              content:
                '{"recommended": true, "score": 1, "confidence": 0.9, "reason": "Strong skill and experience match."}',
            },
          },
        ],
        usage: { prompt_tokens: 90, completion_tokens: 15, total_tokens: 105 },
      });

    await orchestrator.runRecommendation(profileId);

    const scored = profiles.get(profileId);
    // skill=1.0 (2/2 overlap), exp=1.0 (4 within 2-5), loc=1.0 (Remote) -> 0.5+0.3+0.2=1.0
    expect(scored.recommendationScore).toBe(1);
    expect(scored.recommended).toBe(true);
    expect(scored.recommendationConfidence).toBeGreaterThan(0);
    expect(typeof scored.recommendationLatencyMs).toBe("number");

    // ---- Phase 3: Shortlist (real ownership check, real controller) ----
    const shortlistReq = {
      params: { id: String(profileId) },
      user: {
        id: OPENING.hiringManagerId,
        role: "HIRING_MANAGER",
        tenant: { tenantId: OPENING.tenantId },
      },
    } as any;
    const shortlistRes = mockRes();

    await shortlistProfile(shortlistReq, shortlistRes);

    expect(shortlistRes.status).toHaveBeenCalledWith(200);
    const final = profiles.get(profileId);
    expect(final.status).toBe("SHORTLISTED");
    expect(final.shortlistedBy).toBe(OPENING.hiringManagerId);
    // The score computed in Phase 2 must survive untouched into the final state.
    expect(final.recommendationScore).toBe(1);
  });
});
