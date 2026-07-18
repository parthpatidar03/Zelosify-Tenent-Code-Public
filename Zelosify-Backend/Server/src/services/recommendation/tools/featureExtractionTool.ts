/**
 * Feature Extraction Tool
 *
 * Extracts non-score features from structured resume data and opening requirements.
 * This tool computes the feature vector's non-score components.
 *
 * NOTE: The caller (orchestrator) is responsible for merging this output with
 * the scoring engine output to form the complete FeatureVector that includes
 * skillMatchScore, experienceMatchScore, and locationMatchScore.
 */

import { skillNormalizationTool } from "./skillNormalizationTool.js";

export interface ResumeData {
  experienceYears: number;
  skills: string[];
  location: string;
}

export interface Opening {
  experienceMin: number;
  experienceMax?: number | null;
  requiredSkills: string[];
  location?: string | null;
}

/**
 * Extracts feature vector components from structured resume and opening data.
 * Does NOT compute match scores - that is the responsibility of the scoring engine.
 *
 * @param structuredResume - Resume data with extracted experience, skills, and location
 * @param opening - Opening requirements with min/max experience and required skills
 * @returns Feature vector with experienceYears, normalized skills, and location
 */
export function featureExtractionTool(
  structuredResume: ResumeData,
  opening: Opening
): {
  experienceYears: number;
  skills: string[];
  location: string;
} {
  // Normalize candidate's skills
  const normalizedSkills = skillNormalizationTool(structuredResume.skills || []);

  // Extract location, default to empty string if not provided
  const location = (structuredResume.location || "").trim();

  return {
    experienceYears: structuredResume.experienceYears || 0,
    skills: normalizedSkills,
    location,
  };
}
