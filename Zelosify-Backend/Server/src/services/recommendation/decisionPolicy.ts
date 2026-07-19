/**
 * Decision Policy — the deterministic classification layer of the agent
 * architecture (checklist section 6). Turns a final score into a recommendation
 * label using the exact thresholds from the spec. The LLM never decides this;
 * it's pure, explainable arithmetic on the deterministic score.
 */
export type RecommendationLabel =
  | "Recommended"
  | "Borderline"
  | "Not Recommended";

/**
 * Thresholds (checklist section 6, Decision thresholds):
 *   score >= 0.75  -> Recommended
 *   0.5 <= score < 0.75 -> Borderline
 *   score < 0.5    -> Not Recommended
 */
export function classify(finalScore: number): RecommendationLabel {
  if (finalScore >= 0.75) return "Recommended";
  if (finalScore >= 0.5) return "Borderline";
  return "Not Recommended";
}

/**
 * The boolean `recommended` field of the agent output. Only a "Recommended"
 * label (score >= 0.75) counts as recommended=true.
 */
export function isRecommended(finalScore: number): boolean {
  return finalScore >= 0.75;
}
