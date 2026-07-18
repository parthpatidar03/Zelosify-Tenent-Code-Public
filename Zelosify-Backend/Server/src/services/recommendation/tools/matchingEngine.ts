/**
 * Matching Engine
 *
 * Computes individual match scores for:
 * - Experience match (comparing candidate experience with opening requirements)
 * - Skill match (overlap between candidate skills and required skills)
 * - Location match (comparing candidate and opening locations)
 *
 * All scores are normalized to 0-1 range.
 */

/**
 * Computes experience match score based on candidate years vs. opening requirements.
 *
 * Scoring logic:
 * - If candidate years < minimum required: 0
 * - If candidate years within [min, max]: 1
 * - If candidate years > maximum (when max is defined): 0.8
 * - If maximum is null/undefined (no upper bound): treat as 1 (anything >= min is perfect)
 *
 * @param candidateYears - Years of experience the candidate has
 * @param experienceMin - Minimum years required by opening
 * @param experienceMax - Maximum years acceptable for opening (null = no upper bound)
 * @returns Match score between 0 and 1
 */
export function computeExperienceMatch(
  candidateYears: number,
  experienceMin: number,
  experienceMax?: number | null
): number {
  if (candidateYears < experienceMin) {
    return 0;
  }

  // Handle null/undefined experienceMax as "no upper bound"
  if (experienceMax === null || experienceMax === undefined) {
    return 1;
  }

  if (candidateYears <= experienceMax) {
    return 1;
  }

  // candidateYears > experienceMax
  return 0.8;
}

/**
 * Computes skill match score based on overlap between candidate and required skills.
 *
 * Scoring logic:
 * - Count the number of candidate skills that match required skills (case-insensitive)
 * - Divide by the number of required skills
 * - If no required skills, return 0
 *
 * Assumes skills are already normalized (lowercase, deduplicated).
 *
 * @param candidateSkills - Array of candidate's normalized skills
 * @param requiredSkills - Array of required skills for opening
 * @returns Match score between 0 and 1
 */
export function computeSkillMatch(
  candidateSkills: string[],
  requiredSkills: string[]
): number {
  if (!Array.isArray(requiredSkills) || requiredSkills.length === 0) {
    return 0;
  }

  if (!Array.isArray(candidateSkills) || candidateSkills.length === 0) {
    return 0;
  }

  // Normalize required skills to lowercase for comparison
  const normalizedRequired = requiredSkills.map((skill) =>
    skill.trim().toLowerCase()
  );

  // Count matches
  let matchCount = 0;
  for (const candidateSkill of candidateSkills) {
    if (
      normalizedRequired.includes(candidateSkill.trim().toLowerCase())
    ) {
      matchCount++;
    }
  }

  return matchCount / normalizedRequired.length;
}

/**
 * Computes location match score based on candidate and opening locations.
 *
 * Scoring logic:
 * - If opening location is "Remote" (case-insensitive): 1
 * - If candidate location exactly matches opening location (case-insensitive): 1
 * - Otherwise (location mismatch): 0.5
 *
 * @param candidateLocation - Location of the candidate
 * @param openingLocation - Location requirement of the opening
 * @returns Match score (0.5, 1)
 */
export function computeLocationMatch(
  candidateLocation: string,
  openingLocation: string | null | undefined
): number {
  const normalizedOpening = (openingLocation || "").trim().toLowerCase();
  const normalizedCandidate = (candidateLocation || "").trim().toLowerCase();

  // Check if opening is remote
  if (normalizedOpening === "remote") {
    return 1;
  }

  // Check for exact match
  if (
    normalizedCandidate.length > 0 &&
    normalizedCandidate === normalizedOpening
  ) {
    return 1;
  }

  // Default: location mismatch penalty
  return 0.5;
}
