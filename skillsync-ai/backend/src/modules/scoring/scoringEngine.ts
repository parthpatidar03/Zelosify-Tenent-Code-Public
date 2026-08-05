export interface ScoringInput {
  requiredSkills: string[];
  extractedSkills: string[];
  experienceMin: number;
  experienceMax: number | null;
  openingLocation: string;
  candidateLocation: string | null;
  candidateExperienceYears: number | null;
}

export interface ScoringResult {
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
  finalScore: number;
  recommendation: "Recommended" | "Borderline" | "Not Recommended";
  matchedSkills: string[];
  missingSkills: string[];
}

const WEIGHTS = { skill: 0.5, experience: 0.3, location: 0.2 } as const;

const normalize = (s: string) => s.trim().toLowerCase();

/**
 * Pure, deterministic scoring function — the one rule this pipeline protects
 * is that the match score is arithmetic, never an LLM guess. It only
 * consumes data an earlier extraction stage already produced.
 */
export function scoreCandidate(input: ScoringInput): ScoringResult {
  const required = input.requiredSkills.map(normalize);
  const extracted = new Set(input.extractedSkills.map(normalize));

  const matchedSkills = input.requiredSkills.filter((skill) => extracted.has(normalize(skill)));
  const missingSkills = input.requiredSkills.filter((skill) => !extracted.has(normalize(skill)));
  const skillMatchScore = required.length === 0 ? 0 : matchedSkills.length / required.length;

  const experienceMatchScore = scoreExperience(
    input.candidateExperienceYears,
    input.experienceMin,
    input.experienceMax,
  );

  const locationMatchScore = scoreLocation(input.openingLocation, input.candidateLocation);

  const finalScore =
    WEIGHTS.skill * skillMatchScore + WEIGHTS.experience * experienceMatchScore + WEIGHTS.location * locationMatchScore;

  return {
    skillMatchScore: round(skillMatchScore),
    experienceMatchScore: round(experienceMatchScore),
    locationMatchScore: round(locationMatchScore),
    finalScore: round(finalScore),
    recommendation: decideRecommendation(finalScore),
    matchedSkills,
    missingSkills,
  };
}

function scoreExperience(years: number | null, min: number, max: number | null): number {
  if (years === null) return 0;
  if (years < min) return 0;
  if (max === null || years <= max) return 1;
  return 0.8;
}

function scoreLocation(openingLocation: string, candidateLocation: string | null): number {
  if (normalize(openingLocation) === "remote") return 1;
  if (candidateLocation && normalize(candidateLocation) === normalize(openingLocation)) return 1;
  return 0.5;
}

function decideRecommendation(finalScore: number): ScoringResult["recommendation"] {
  if (finalScore >= 0.75) return "Recommended";
  if (finalScore >= 0.5) return "Borderline";
  return "Not Recommended";
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
