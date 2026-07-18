/**
 * Scoring Engine Unit Tests
 *
 * Tests the deterministic scoring logic with exact acceptance criteria
 * from WP-C3's specification.
 */

import { describe, it, expect } from "vitest";
import {
  computeExperienceMatch,
  computeSkillMatch,
  computeLocationMatch,
} from "@/services/recommendation/tools/matchingEngine.js";
import { scoringEngine } from "@/services/recommendation/tools/scoringEngine.js";

describe("Experience Match Scoring", () => {
  it("returns 0 when candidate years < minimum", () => {
    const score = computeExperienceMatch(2, 5, 10);
    expect(score).toBeCloseTo(0, 10);
  });

  it("returns 1 when candidate years = minimum", () => {
    const score = computeExperienceMatch(5, 5, 10);
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 1 when candidate years = maximum", () => {
    const score = computeExperienceMatch(10, 5, 10);
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 0.8 when candidate years > maximum", () => {
    const score = computeExperienceMatch(11, 5, 10);
    expect(score).toBeCloseTo(0.8, 10);
  });

  it("returns 1 when experienceMax is null and years >= minimum", () => {
    const score = computeExperienceMatch(55, 5, null);
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 1 when experienceMax is undefined and years >= minimum", () => {
    const score = computeExperienceMatch(55, 5, undefined);
    expect(score).toBeCloseTo(1, 10);
  });
});

describe("Skill Match Scoring", () => {
  it("returns 0.5 when 2 out of 4 required skills overlap", () => {
    const candidateSkills = ["react", "node.js", "python", "sql"];
    const requiredSkills = ["react", "node.js", "kubernetes", "docker"];
    const score = computeSkillMatch(candidateSkills, requiredSkills);
    expect(score).toBeCloseTo(0.5, 10);
  });

  it("returns 0 when required skills array is empty", () => {
    const candidateSkills = ["react", "node.js"];
    const score = computeSkillMatch(candidateSkills, []);
    expect(score).toBeCloseTo(0, 10);
  });

  it("returns 0 when candidate skills array is empty", () => {
    const score = computeSkillMatch([], ["react", "node.js"]);
    expect(score).toBeCloseTo(0, 10);
  });

  it("handles case-insensitive matching", () => {
    const candidateSkills = ["React", "NODE.JS"];
    const requiredSkills = ["react", "node.js"];
    const score = computeSkillMatch(candidateSkills, requiredSkills);
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 1 when all candidate skills match required skills", () => {
    const candidateSkills = ["react", "node.js", "typescript"];
    const requiredSkills = ["react", "node.js", "typescript"];
    const score = computeSkillMatch(candidateSkills, requiredSkills);
    expect(score).toBeCloseTo(1, 10);
  });
});

describe("Location Match Scoring", () => {
  it('returns 1 when opening location is "Remote" (case-insensitive)', () => {
    const score = computeLocationMatch("New York", "Remote");
    expect(score).toBeCloseTo(1, 10);
  });

  it('returns 1 when opening location is "remote" (lowercase)', () => {
    const score = computeLocationMatch("Chicago", "remote");
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 1 when locations match exactly (case-insensitive)", () => {
    const score = computeLocationMatch("New York", "New York");
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 1 when locations match with different casing", () => {
    const score = computeLocationMatch("new york", "NEW YORK");
    expect(score).toBeCloseTo(1, 10);
  });

  it("returns 0.5 when locations do not match", () => {
    const score = computeLocationMatch("Chicago", "New York");
    expect(score).toBeCloseTo(0.5, 10);
  });

  it("returns 0.5 when opening location is empty/null", () => {
    const score = computeLocationMatch("Chicago", "");
    expect(score).toBeCloseTo(0.5, 10);
  });

  it("returns 0.5 when opening location is null", () => {
    const score = computeLocationMatch("Chicago", null as any);
    expect(score).toBeCloseTo(0.5, 10);
  });
});

describe("Final Score Calculation", () => {
  it("calculates exact final score with known inputs: skill=0.8, exp=1, loc=0.5 → 0.8", () => {
    // Test with explicit score inputs
    const opening = {
      experienceMin: 5,
      experienceMax: 10,
      requiredSkills: ["react", "node.js", "kubernetes", "docker"],
      location: "New York",
    };

    // Candidate data that will produce:
    // - skillMatchScore: 0.8 (4 out of 5 match)
    // - experienceMatchScore: 1.0 (7 years is within 5-10 range)
    // - locationMatchScore: 0.5 (Chicago != New York)
    const candidateSkills = ["react", "node.js", "kubernetes", "docker"]; // 4/4 = 1.0, but we need 0.8
    const candidateExperience = 7;
    const candidateLocation = "Chicago";

    // Actually, let me verify the math more directly:
    // We need: skill=0.8, exp=1.0, loc=0.5
    // formula: 0.5 * 0.8 + 0.3 * 1.0 + 0.2 * 0.5 = 0.4 + 0.3 + 0.1 = 0.8

    // For skill=0.8 with 5 required skills: 4 out of 5 matches
    const requiredSkills5 = [
      "react",
      "node.js",
      "kubernetes",
      "docker",
      "typescript",
    ];
    const candidateSkills4 = ["react", "node.js", "kubernetes", "docker"];

    const result = scoringEngine(
      candidateExperience,
      candidateSkills4,
      candidateLocation,
      {
        experienceMin: 5,
        experienceMax: 10,
        requiredSkills: requiredSkills5,
        location: "New York",
      }
    );

    // Verify component scores
    expect(result.skillMatchScore).toBeCloseTo(0.8, 10); // 4/5
    expect(result.experienceMatchScore).toBeCloseTo(1.0, 10); // 7 in [5,10]
    expect(result.locationMatchScore).toBeCloseTo(0.5, 10); // Chicago != New York

    // Verify final score: 0.5*0.8 + 0.3*1.0 + 0.2*0.5 = 0.4 + 0.3 + 0.1 = 0.8
    expect(result.finalScore).toBeCloseTo(0.8, 10);
  });

  it("calculates final score with perfect match", () => {
    const result = scoringEngine(
      8, // experience within range
      ["react", "node.js"], // all skills match
      "Remote", // opening is remote
      {
        experienceMin: 5,
        experienceMax: 10,
        requiredSkills: ["react", "node.js"],
        location: "Remote",
      }
    );

    expect(result.skillMatchScore).toBeCloseTo(1.0, 10);
    expect(result.experienceMatchScore).toBeCloseTo(1.0, 10);
    expect(result.locationMatchScore).toBeCloseTo(1.0, 10);
    expect(result.finalScore).toBeCloseTo(1.0, 10);
  });

  it("calculates final score with no matches", () => {
    const result = scoringEngine(
      2, // below minimum
      [], // no skills
      "Tokyo", // different location
      {
        experienceMin: 5,
        experienceMax: 10,
        requiredSkills: ["react", "node.js"],
        location: "New York",
      }
    );

    expect(result.skillMatchScore).toBeCloseTo(0, 10);
    expect(result.experienceMatchScore).toBeCloseTo(0, 10);
    expect(result.locationMatchScore).toBeCloseTo(0.5, 10);
    expect(result.finalScore).toBeCloseTo(0.1, 10); // 0.5*0 + 0.3*0 + 0.2*0.5 = 0.1
  });
});
