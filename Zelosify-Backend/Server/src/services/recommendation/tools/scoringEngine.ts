/**
 * Scoring Engine
 *
 * Combines individual match scores into a final recommendation score.
 * Uses deterministic, formula-based scoring (NO LLM involvement).
 *
 * Final Score Formula (mandatory, exact):
 * finalScore = (0.5 * skillMatchScore) + (0.3 * experienceMatchScore) + (0.2 * locationMatchScore)
 */

import {
  computeExperienceMatch,
  computeSkillMatch,
  computeLocationMatch,
} from "./matchingEngine.js";

export interface FeatureVector {
  experienceYears: number;
  skills: string[];
  location: string;
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
}

export interface ScoringOutput {
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
  finalScore: number;
}

export interface Opening {
  experienceMin: number;
  experienceMax?: number | null;
  requiredSkills: string[];
  location?: string | null;
}

/**
 * Scores a feature vector against opening requirements.
 *
 * Computes three individual match scores and combines them using weighted formula:
 * finalScore = (0.5 * skillMatchScore) + (0.3 * experienceMatchScore) + (0.2 * locationMatchScore)
 *
 * @param candidateExperienceYears - Candidate's years of experience
 * @param candidateSkills - Candidate's normalized skills
 * @param candidateLocation - Candidate's location
 * @param opening - Opening requirements (experienceMin, experienceMax, requiredSkills, location)
 * @returns Scoring output with all three match scores and final score
 */
export function scoringEngine(
  candidateExperienceYears: number,
  candidateSkills: string[],
  candidateLocation: string,
  opening: Opening
): ScoringOutput {
  // Compute individual match scores using matching engine
  const skillMatchScore = computeSkillMatch(
    candidateSkills,
    opening.requiredSkills || []
  );
  const experienceMatchScore = computeExperienceMatch(
    candidateExperienceYears,
    opening.experienceMin,
    opening.experienceMax
  );
  const locationMatchScore = computeLocationMatch(
    candidateLocation,
    opening.location
  );

  // Apply weighted formula: exact as specified
  // finalScore = (0.5 * skillMatchScore) + (0.3 * experienceMatchScore) + (0.2 * locationMatchScore)
  const finalScore =
    0.5 * skillMatchScore +
    0.3 * experienceMatchScore +
    0.2 * locationMatchScore;

  return {
    skillMatchScore,
    experienceMatchScore,
    locationMatchScore,
    finalScore,
  };
}
