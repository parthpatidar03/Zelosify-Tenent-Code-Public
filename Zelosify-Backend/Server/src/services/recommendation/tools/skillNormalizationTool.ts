/**
 * Skill Normalization Tool
 *
 * Normalizes raw skill strings by:
 * - Converting to lowercase
 * - Trimming whitespace
 * - Collapsing known synonyms
 * - Deduplicating
 * - Removing empty strings
 */

// Mapping of skill synonyms to their canonical form
const SKILL_SYNONYM_MAP: Record<string, string> = {
  reactjs: "react",
  "react.js": "react",
  "react js": "react",
  nodejs: "node.js",
  node: "node.js",
  "node js": "node.js",
  js: "javascript",
  postgres: "postgresql",
  psql: "postgresql",
  k8s: "kubernetes",
  "k-8-s": "kubernetes",
};

/**
 * Normalizes an array of raw skill strings
 * @param rawSkills - Array of skill strings to normalize
 * @returns Array of normalized, deduplicated skill strings
 */
export function skillNormalizationTool(rawSkills: string[]): string[] {
  if (!Array.isArray(rawSkills)) {
    return [];
  }

  const normalized = new Set<string>();

  for (const skill of rawSkills) {
    if (typeof skill !== "string") continue;

    // Trim and lowercase
    let processed = skill.trim().toLowerCase();

    // Skip empty strings
    if (processed.length === 0) continue;

    // Apply synonym mapping
    if (SKILL_SYNONYM_MAP[processed]) {
      processed = SKILL_SYNONYM_MAP[processed];
    }

    // Add to set (automatically deduplicates)
    normalized.add(processed);
  }

  // Return as sorted array for consistency
  return Array.from(normalized).sort();
}
