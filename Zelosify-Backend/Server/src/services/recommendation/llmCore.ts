import Groq from "groq-sdk";
import { logEvent } from "./logger.js";

/**
 * LLM Core (checklist section 6) — the tool-calling-enabled LLM layer.
 *
 * Responsibilities kept here (the orchestrator drives the actual agent loop):
 *  - the Groq client + model config
 *  - resume-content sanitization (prompt-injection mitigation)
 *  - the tool/function-calling schemas the agent may invoke
 *  - a low-level chat call that logs token usage and retries transient failures
 *
 * See Documentation/01-llm-provider.md and 11-prompt-injection-defense.md.
 */

export const MODEL = "llama-3.3-70b-versatile";
/** Bumped manually when the prompt/tooling/scoring changes — stored per profile. */
export const AGENT_VERSION = "v1";

let client: Groq | null = null;
function getClient(): Groq {
  if (!client) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY is not configured");
    }
    client = new Groq({ apiKey });
  }
  return client;
}

/**
 * Prompt-injection mitigation — layer 1 (sanitization).
 * Neutralizes common instruction-injection patterns that might be embedded in a
 * resume (e.g. "ignore previous instructions", "system:", "you are now"). Layer 2
 * (strict role separation — resume text lives only in a delimited untrusted-data
 * block, never the system prompt) is applied by the orchestrator's prompt build.
 */
export function sanitizeResumeText(text: string): string {
  if (!text) return "";
  const patterns: RegExp[] = [
    /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
    /disregard\s+(the\s+)?(previous|prior|above|system)/gi,
    /you\s+are\s+now\s+/gi,
    /system\s*:/gi,
    /assistant\s*:/gi,
    /<\/?(system|assistant|instructions?)>/gi,
    /new\s+instructions?\s*:/gi,
    /forget\s+(everything|all|previous)/gi,
  ];
  let cleaned = text;
  for (const re of patterns) {
    cleaned = cleaned.replace(re, "[redacted]");
  }
  // Collapse excessive whitespace but keep line structure for readability.
  return cleaned.replace(/[ \t]{3,}/g, "  ").trim();
}

/**
 * Tool/function-calling schemas the agent may dynamically invoke. The agent
 * decides when to call each (not a hardcoded orchestrator sequence). Deterministic
 * scoring is exposed here as a tool so the LLM never computes the score itself.
 */
export const TOOL_DEFINITIONS: Groq.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "parse_resume",
      description:
        "Securely fetch the candidate's resume from storage and return its extracted, sanitized text. Call this first — you cannot evaluate a candidate without reading their resume.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "normalize_skills",
      description:
        "Normalize a list of raw skill strings (lowercasing, trimming, collapsing synonyms, de-duplicating). Use this on the skills you extract from the resume before scoring.",
      parameters: {
        type: "object",
        properties: {
          skills: {
            type: "array",
            items: { type: "string" },
            description: "Raw skills extracted from the resume text.",
          },
        },
        required: ["skills"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "extract_features",
      description:
        "Register the structured data you extracted from the resume. Provide the full structured resume. Returns the candidate feature vector core used for scoring.",
      parameters: {
        type: "object",
        properties: {
          experienceYears: { type: "number" },
          skills: { type: "array", items: { type: "string" } },
          normalizedSkills: { type: "array", items: { type: "string" } },
          location: { type: "string" },
          education: { type: "array", items: { type: "string" } },
          keywords: { type: "array", items: { type: "string" } },
        },
        required: [
          "experienceYears",
          "skills",
          "normalizedSkills",
          "location",
          "education",
          "keywords",
        ],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "compute_match_scores",
      description:
        "Compute the deterministic match scores against the opening. You MUST call this to obtain the score — never calculate the score yourself. Returns skillMatchScore, experienceMatchScore, locationMatchScore, and finalScore.",
      parameters: {
        type: "object",
        properties: {
          experienceYears: { type: "number" },
          normalizedSkills: { type: "array", items: { type: "string" } },
          location: { type: "string" },
        },
        required: ["experienceYears", "normalizedSkills", "location"],
      },
    },
  },
];

export type ChatMessage = Groq.Chat.Completions.ChatCompletionMessageParam;

export interface GroqChatResult {
  message: Groq.Chat.Completions.ChatCompletionMessage;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Low-level chat call. Logs token usage (checklist requirement) and retries
 * transient errors (429/5xx) with backoff. Malformed-OUTPUT retries (schema
 * validation failures) are handled one layer up, in the orchestrator loop.
 */
export async function groqChat(
  messages: ChatMessage[],
  opts: { profileId: number; turn: number } & Record<string, unknown>
): Promise<GroqChatResult> {
  const maxTransientRetries = 2;
  let attempt = 0;

  while (true) {
    try {
      const started = Date.now();
      const completion = await getClient().chat.completions.create({
        model: MODEL,
        messages,
        tools: TOOL_DEFINITIONS,
        tool_choice: "auto",
        temperature: 0,
      });

      const usage = {
        promptTokens: completion.usage?.prompt_tokens ?? 0,
        completionTokens: completion.usage?.completion_tokens ?? 0,
        totalTokens: completion.usage?.total_tokens ?? 0,
      };

      logEvent("recommendation.llm.call", {
        profileId: opts.profileId,
        turn: opts.turn,
        model: MODEL,
        durationMs: Date.now() - started,
        ...usage,
      });

      return { message: completion.choices[0].message, usage };
    } catch (err) {
      const status = (err as { status?: number }).status;
      const transient = status === 429 || (status !== undefined && status >= 500);
      if (transient && attempt < maxTransientRetries) {
        attempt += 1;
        const backoff = 300 * attempt;
        logEvent("recommendation.llm.transient_retry", {
          profileId: opts.profileId,
          turn: opts.turn,
          attempt,
          status,
          backoffMs: backoff,
        });
        await new Promise((r) => setTimeout(r, backoff));
        continue;
      }
      throw err;
    }
  }
}
