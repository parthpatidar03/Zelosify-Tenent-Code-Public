import { describe, expect, it } from "vitest";
import { scoreCandidate } from "../../src/modules/scoring/scoringEngine.js";

const base = {
  requiredSkills: ["React", "TypeScript", "Node.js", "SQL"],
  extractedSkills: ["React", "TypeScript"],
  experienceMin: 3,
  experienceMax: 6,
  openingLocation: "Austin, TX",
  candidateLocation: "Austin, TX",
  candidateExperienceYears: 4,
};

describe("scoreCandidate", () => {
  it("computes skill match as overlap / required.length", () => {
    const result = scoreCandidate(base);
    expect(result.skillMatchScore).toBeCloseTo(0.5);
    expect(result.matchedSkills).toEqual(["React", "TypeScript"]);
    expect(result.missingSkills).toEqual(["Node.js", "SQL"]);
  });

  it("is case-insensitive when matching skills", () => {
    const result = scoreCandidate({ ...base, extractedSkills: ["react", "typescript", "node.js", "sql"] });
    expect(result.skillMatchScore).toBe(1);
  });

  it("scores experience 0 when below minimum", () => {
    const result = scoreCandidate({ ...base, candidateExperienceYears: 1 });
    expect(result.experienceMatchScore).toBe(0);
  });

  it("scores experience 1 within [min, max]", () => {
    const result = scoreCandidate({ ...base, candidateExperienceYears: 5 });
    expect(result.experienceMatchScore).toBe(1);
  });

  it("scores experience 1 at the exact boundaries", () => {
    expect(scoreCandidate({ ...base, candidateExperienceYears: 3 }).experienceMatchScore).toBe(1);
    expect(scoreCandidate({ ...base, candidateExperienceYears: 6 }).experienceMatchScore).toBe(1);
  });

  it("scores experience 0.8 when above maximum", () => {
    const result = scoreCandidate({ ...base, candidateExperienceYears: 10 });
    expect(result.experienceMatchScore).toBe(0.8);
  });

  it("treats a null experienceMax as unbounded above minimum", () => {
    const result = scoreCandidate({ ...base, experienceMax: null, candidateExperienceYears: 50 });
    expect(result.experienceMatchScore).toBe(1);
  });

  it("scores experience 0 when years is unknown (extraction failed)", () => {
    const result = scoreCandidate({ ...base, candidateExperienceYears: null });
    expect(result.experienceMatchScore).toBe(0);
  });

  it("scores location 1 for a remote opening regardless of candidate location", () => {
    const result = scoreCandidate({ ...base, openingLocation: "Remote", candidateLocation: "Nowhere" });
    expect(result.locationMatchScore).toBe(1);
  });

  it("scores location 1 for an exact case-insensitive match", () => {
    const result = scoreCandidate({ ...base, openingLocation: "Austin, TX", candidateLocation: "austin, tx" });
    expect(result.locationMatchScore).toBe(1);
  });

  it("scores location 0.5 on mismatch or unknown candidate location", () => {
    expect(scoreCandidate({ ...base, candidateLocation: "Seattle, WA" }).locationMatchScore).toBe(0.5);
    expect(scoreCandidate({ ...base, candidateLocation: null }).locationMatchScore).toBe(0.5);
  });

  it("computes finalScore as the 0.5/0.3/0.2 weighted sum", () => {
    const result = scoreCandidate(base);
    const expected = 0.5 * result.skillMatchScore + 0.3 * result.experienceMatchScore + 0.2 * result.locationMatchScore;
    expect(result.finalScore).toBeCloseTo(expected, 5);
  });

  it("recommends 'Recommended' at or above 0.75", () => {
    const result = scoreCandidate({
      ...base,
      extractedSkills: base.requiredSkills,
      candidateExperienceYears: 4,
      candidateLocation: "Austin, TX",
    });
    expect(result.finalScore).toBeGreaterThanOrEqual(0.75);
    expect(result.recommendation).toBe("Recommended");
  });

  it("recommends 'Borderline' between 0.5 and 0.75", () => {
    // skill 0.5, experience 1, location 0.5 (mismatch) -> 0.25 + 0.3 + 0.1 = 0.65
    const result = scoreCandidate({ ...base, candidateLocation: "Seattle, WA" });
    expect(result.finalScore).toBeGreaterThanOrEqual(0.5);
    expect(result.finalScore).toBeLessThan(0.75);
    expect(result.recommendation).toBe("Borderline");
  });

  it("is 'Recommended' at the exact 0.75 boundary", () => {
    // skill 0.5, experience 1, location 1 -> 0.25 + 0.3 + 0.2 = 0.75
    const result = scoreCandidate(base);
    expect(result.finalScore).toBe(0.75);
    expect(result.recommendation).toBe("Recommended");
  });

  it("recommends 'Not Recommended' below 0.5", () => {
    const result = scoreCandidate({
      ...base,
      extractedSkills: [],
      candidateExperienceYears: 0,
      candidateLocation: "Nowhere",
    });
    expect(result.finalScore).toBeLessThan(0.5);
    expect(result.recommendation).toBe("Not Recommended");
  });

  it("does not divide by zero when an opening somehow has no required skills", () => {
    const result = scoreCandidate({ ...base, requiredSkills: [] });
    expect(result.skillMatchScore).toBe(0);
    expect(Number.isFinite(result.finalScore)).toBe(true);
  });
});
