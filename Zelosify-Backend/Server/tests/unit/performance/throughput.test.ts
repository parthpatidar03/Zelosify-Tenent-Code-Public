import { describe, it, expect, vi, beforeAll } from "vitest";

/**
 * Performance test (checklist section 10 & 7): simulate 100 profiles through the
 * real orchestrator and verify P95 latency < 2000ms, matching the strict
 * performance constraints in checklist section 7.
 *
 * SCOPE NOTE (documented per REQUIREMENTS_TRACEABILITY.md's "deferred to
 * runtime" item): the Groq network call itself is mocked here, resolving near-
 * instantly. Running 100 *real* LLM calls in a test suite would be slow, cost
 * API quota, and be flaky (network variance unrelated to our code). What this
 * test DOES prove for real: the orchestrator's own overhead — JSON parsing,
 * schema validation, the deterministic scoring engine, decision policy, and
 * persistence — comfortably fits inside the SLA budget even at 100x volume.
 * Live Groq latency (typically 200-600ms for this model) is well within the
 * remaining headroom below 1500ms/2000ms, as separately verified by the live
 * smoke test (scripts/e2eAgentTest.ts) run against the real API.
 */

process.env.GROQ_API_KEY = "test-key";

const PROFILE_COUNT = 100;
const profiles = new Map<number, any>();

for (let i = 1; i <= PROFILE_COUNT; i++) {
  profiles.set(i, {
    id: i,
    s3Key: `tenant-A/opening-1/${i}_resume.pdf`,
    opening: {
      title: "Frontend Developer",
      description: "d",
      location: "Remote",
      experienceMin: 2,
      experienceMax: 5,
      requiredSkills: ["react", "typescript"],
    },
  });
}

vi.mock("@/config/prisma/prisma.js", () => ({
  default: {
    hiringProfile: {
      findUnique: vi.fn(async ({ where }: any) => profiles.get(where.id) ?? null),
    },
    $transaction: vi.fn(async (fn: any) =>
      fn({
        hiringProfile: {
          update: vi.fn(async ({ where, data }: any) => {
            const updated = { ...profiles.get(where.id), ...data };
            profiles.set(where.id, updated);
            return updated;
          }),
        },
      })
    ),
  },
}));

vi.mock("@/services/recommendation/tools/resumeParsingTool.js", () => ({
  resumeParsingTool: vi.fn().mockResolvedValue({
    rawText: "Jane Dev. 4 years experience. Skills: React, TypeScript. Remote.",
    sourceFormat: "pdf",
    extractionSucceeded: true,
  }),
}));

function toolCallMessage(name: string, args: Record<string, unknown>) {
  return {
    role: "assistant",
    content: null,
    tool_calls: [
      { id: "call_1", type: "function", function: { name, arguments: JSON.stringify(args) } },
    ],
  };
}

const scoreCallResponse = {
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
};

const finalAnswerResponse = {
  choices: [
    {
      message: {
        role: "assistant",
        content:
          '{"recommended": true, "score": 1, "confidence": 0.9, "reason": "Strong match."}',
      },
    },
  ],
  usage: { prompt_tokens: 90, completion_tokens: 15, total_tokens: 105 },
};

vi.mock("groq-sdk", () => {
  let callCount = 0;
  class FakeGroq {
    chat = {
      completions: {
        create: vi.fn(async () => {
          callCount++;
          // Two-turn pattern per profile: tool call, then final JSON answer.
          return callCount % 2 === 1 ? scoreCallResponse : finalAnswerResponse;
        }),
      },
    };
  }
  return { default: FakeGroq };
});

function percentile(sorted: number[], p: number): number {
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(idx, sorted.length - 1))];
}

describe("Performance: 100 simulated profiles", () => {
  let latencies: number[] = [];

  beforeAll(async () => {
    const { orchestrator } = await import("@/services/recommendation/orchestrator.js");

    for (let i = 1; i <= PROFILE_COUNT; i++) {
      await orchestrator.runRecommendation(i);
      const stored = profiles.get(i);
      expect(stored.recommended).toBe(true); // sanity: every run actually scored
      latencies.push(stored.recommendationLatencyMs);
    }
  });

  it("P95 latency stays under the 2000ms system-wide SLA (checklist section 7)", () => {
    const sorted = [...latencies].sort((a, b) => a - b);
    const p95 = percentile(sorted, 95);

    expect(latencies).toHaveLength(PROFILE_COUNT);
    expect(p95).toBeLessThan(2000);
  });

  it("every individual profile's latency is stored and under the 1500ms per-profile budget", () => {
    for (const ms of latencies) {
      expect(typeof ms).toBe("number");
      expect(ms).toBeLessThan(1500);
    }
  });
});
