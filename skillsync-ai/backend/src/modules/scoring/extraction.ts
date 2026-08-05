import { KNOWN_LOCATIONS, SKILL_ALIASES } from "./skillsDictionary.js";

export interface ExtractionResult {
  skills: string[];
  experienceYears: number | null;
  location: string | null;
}

/**
 * Deterministic, rule-based resume "understanding" stage. It plays the role
 * an LLM tool call would play in a production agent (turn unstructured text
 * into structured fields) but needs no API key, no network call, and no
 * per-request cost — which is what makes this demo runnable offline.
 */
export function extractFromResume(resumeText: string): ExtractionResult {
  const text = resumeText.toLowerCase();

  const skills = Object.entries(SKILL_ALIASES)
    .filter(([, aliases]) => aliases.some((alias) => text.includes(alias)))
    .map(([canonical]) => canonical);

  const experienceYears = extractExperienceYears(text);
  const location = extractLocation(text);

  return { skills, experienceYears, location };
}

function extractExperienceYears(text: string): number | null {
  const patterns = [/(\d+)\+?\s*years?\s+(?:of\s+)?experience/, /experience[:\s]+(\d+)\+?\s*years?/];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}

function extractLocation(text: string): string | null {
  const found = KNOWN_LOCATIONS.find((loc) => text.includes(loc.toLowerCase()));
  return found ?? null;
}
