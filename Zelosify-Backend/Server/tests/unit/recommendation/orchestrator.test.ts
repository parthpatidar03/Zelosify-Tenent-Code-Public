import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Verifies WP-C6/C7's malformed-output retry path (checklist Strict Failure
 * Condition: "No retry logic on malformed LLM responses") deterministically,
 * without depending on a live LLM producing a malformed response on demand.
 * Also verifies the "scoring tool must actually be called" guard and that the
 * persisted score is always the deterministic tool's score, never the LLM's
 * self-reported one.
 */

const updateMock = vi.fn().mockResolvedValue({});
const findUniqueMock = vi.fn();

vi.mock("@/config/prisma/prisma.js", () => ({
  default: {
    hiringProfile: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({ hiringProfile: { update: (...args: unknown[]) => updateMock(...args) } }),
  },
}));

vi.mock("@/services/recommendation/tools/resumeParsingTool.js", () => ({
  resumeParsingTool: vi.fn().mockResolvedValue({
    rawText: "Jane Dev. 4 years. Skills: React, TypeScript.",
    sourceFormat: "pdf",
    extractionSucceeded: true,
  }),
}));

const chatCreateMock = vi.fn();

vi.mock("groq-sdk", () => {
  class FakeGroq {
    chat = { completions: { create: (...args: unknown[]) => chatCreateMock(...args) } };
  }
  return { default: FakeGroq };
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GROQ_API_KEY = "test-key";
  findUniqueMock.mockResolvedValue({
    id: 1,
    s3Key: "tenant/opening/123_resume.pdf",
    opening: {
      title: "Frontend Developer",
      description: "d",
      location: "Remote",
      experienceMin: 2,
      experienceMax: 5,
      requiredSkills: ["react", "typescript"],
    },
  });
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

describe("orchestrator.runRecommendation — malformed retry + score authority", () => {
  it("retries once on malformed final output, then persists the deterministic score (not the LLM's)", async () => {
    // Turn 0: LLM calls compute_match_scores directly (skip extract_features for brevity).
    chatCreateMock
      .mockResolvedValueOnce({
        choices: [{ message: toolCallMessage("compute_match_scores", {
          experienceYears: 4,
          normalizedSkills: ["react", "typescript"],
          location: "Remote",
        }) }],
        usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
      })
      // Turn 1: malformed final answer (missing required "reason" field).
      .mockResolvedValueOnce({
        choices: [{ message: { role: "assistant", content: '{"recommended": true, "score": 1.5, "confidence": 2}' } }],
        usage: { prompt_tokens: 90, completion_tokens: 15, total_tokens: 105 },
      })
      // Turn 2 (after malformed retry): valid final answer, but LLM lies about the score.
      .mockResolvedValueOnce({
        choices: [{ message: { role: "assistant", content: '{"recommended": true, "score": 0.05, "confidence": 0.9, "reason": "test reason"}' } }],
        usage: { prompt_tokens: 95, completion_tokens: 18, total_tokens: 113 },
      });

    const { orchestrator } = await import("@/services/recommendation/orchestrator.js");
    await orchestrator.runRecommendation(1);

    // Retried exactly once after the malformed turn (3 total LLM calls).
    expect(chatCreateMock).toHaveBeenCalledTimes(3);

    expect(updateMock).toHaveBeenCalledTimes(1);
    const persisted = updateMock.mock.calls[0][0].data;

    // Deterministic score for (skill=1.0, exp=1.0, loc=1.0) = 0.5+0.3+0.2 = 1.0 —
    // must be persisted even though the LLM's final text claimed score=0.05.
    expect(persisted.recommendationScore).toBe(1);
    expect(persisted.recommended).toBe(true);
    expect(persisted.recommendationVersion).toBe("v1");
    expect(typeof persisted.recommendationLatencyMs).toBe("number");
    expect(persisted.recommendationTrace).toBeTruthy();
    expect(persisted.recommendationTrace.malformedRetries).toBe(1);
  });

  it("never persists anything if the scoring tool is never invoked", async () => {
    chatCreateMock.mockResolvedValueOnce({
      choices: [{ message: { role: "assistant", content: '{"recommended": true, "score": 0.9, "confidence": 0.9, "reason": "no tool call"}' } }],
      usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 },
    });

    const { orchestrator } = await import("@/services/recommendation/orchestrator.js");
    await orchestrator.runRecommendation(1);

    expect(updateMock).not.toHaveBeenCalled();
  });
});
