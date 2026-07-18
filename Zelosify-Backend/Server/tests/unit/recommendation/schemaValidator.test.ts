/**
 * Schema Validator Unit Tests
 *
 * Tests all four validation functions with valid and invalid (malformed) inputs.
 */

import { describe, it, expect } from "vitest";
import {
  validateResumeExtraction,
  validateFeatureVector,
  validateScoringOutput,
  validateAgentOutput,
} from "@/services/recommendation/schemaValidator.js";

describe("Resume Extraction Validator", () => {
  it("validates correct resume extraction data", () => {
    const validData = {
      experienceYears: 5,
      skills: ["react", "node.js"],
      normalizedSkills: ["node.js", "react"],
      location: "New York",
      education: ["BS Computer Science"],
      keywords: ["typescript", "aws"],
    };

    const result = validateResumeExtraction(validData);
    expect(result.valid).toBe(true);
    expect(result.errors).toBeUndefined();
  });

  it("rejects data with missing required fields", () => {
    const malformedData = {
      experienceYears: 5,
      skills: ["react", "node.js"],
      // missing normalizedSkills, location, education, keywords
    };

    const result = validateResumeExtraction(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect(Array.isArray(result.errors)).toBe(true);
    expect((result.errors as string[]).length).toBeGreaterThan(0);
  });

  it("rejects data with wrong type for experienceYears", () => {
    const malformedData = {
      experienceYears: "5 years", // should be number
      skills: ["react"],
      normalizedSkills: ["react"],
      location: "New York",
      education: ["BS"],
      keywords: ["typescript"],
    };

    const result = validateResumeExtraction(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect((result.errors as string[]).length).toBeGreaterThan(0);
  });

  it("rejects data with wrong type for skills (should be array)", () => {
    const malformedData = {
      experienceYears: 5,
      skills: "react, node.js", // should be array
      normalizedSkills: ["react", "node.js"],
      location: "New York",
      education: ["BS"],
      keywords: ["typescript"],
    };

    const result = validateResumeExtraction(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });
});

describe("Feature Vector Validator", () => {
  it("validates correct feature vector data", () => {
    const validData = {
      experienceYears: 5,
      skills: ["react", "node.js"],
      location: "New York",
      skillMatchScore: 0.8,
      experienceMatchScore: 1.0,
      locationMatchScore: 0.5,
    };

    const result = validateFeatureVector(validData);
    expect(result.valid).toBe(true);
    expect(result.errors).toBeUndefined();
  });

  it("rejects data with missing required fields", () => {
    const malformedData = {
      experienceYears: 5,
      skills: ["react"],
      // missing location and scores
    };

    const result = validateFeatureVector(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect((result.errors as string[]).length).toBeGreaterThan(0);
  });

  it("rejects data with wrong type for score fields", () => {
    const malformedData = {
      experienceYears: 5,
      skills: ["react"],
      location: "New York",
      skillMatchScore: "0.8", // should be number
      experienceMatchScore: 1.0,
      locationMatchScore: 0.5,
    };

    const result = validateFeatureVector(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });
});

describe("Scoring Output Validator", () => {
  it("validates correct scoring output data", () => {
    const validData = {
      skillMatchScore: 0.8,
      experienceMatchScore: 1.0,
      locationMatchScore: 0.5,
      finalScore: 0.8,
    };

    const result = validateScoringOutput(validData);
    expect(result.valid).toBe(true);
    expect(result.errors).toBeUndefined();
  });

  it("rejects data with missing required fields", () => {
    const malformedData = {
      skillMatchScore: 0.8,
      experienceMatchScore: 1.0,
      // missing locationMatchScore and finalScore
    };

    const result = validateScoringOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect((result.errors as string[]).length).toBeGreaterThan(0);
  });

  it("rejects data with scores outside 0-1 range", () => {
    const malformedData = {
      skillMatchScore: 1.5, // out of range
      experienceMatchScore: 1.0,
      locationMatchScore: 0.5,
      finalScore: 0.8,
    };

    const result = validateScoringOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });

  it("rejects negative scores", () => {
    const malformedData = {
      skillMatchScore: -0.1, // negative
      experienceMatchScore: 1.0,
      locationMatchScore: 0.5,
      finalScore: 0.8,
    };

    const result = validateScoringOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });

  it("accepts boundary values 0 and 1", () => {
    const validData = {
      skillMatchScore: 0,
      experienceMatchScore: 1,
      locationMatchScore: 0.5,
      finalScore: 1,
    };

    const result = validateScoringOutput(validData);
    expect(result.valid).toBe(true);
  });
});

describe("Agent Output Validator", () => {
  it("validates correct agent output data", () => {
    const validData = {
      recommended: true,
      score: 0.8,
      confidence: 0.95,
      reason: "Strong match on core skills and experience level",
    };

    const result = validateAgentOutput(validData);
    expect(result.valid).toBe(true);
    expect(result.errors).toBeUndefined();
  });

  it("rejects data with missing required fields", () => {
    const malformedData = {
      recommended: true,
      score: 0.8,
      // missing confidence and reason
    };

    const result = validateAgentOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect((result.errors as string[]).length).toBeGreaterThan(0);
  });

  it("rejects data with wrong type for recommended", () => {
    const malformedData = {
      recommended: "true", // should be boolean
      score: 0.8,
      confidence: 0.95,
      reason: "Test reason",
    };

    const result = validateAgentOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });

  it("rejects data with empty reason string", () => {
    const malformedData = {
      recommended: true,
      score: 0.8,
      confidence: 0.95,
      reason: "", // minLength: 1 violation
    };

    const result = validateAgentOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });

  it("rejects data with score outside 0-1 range", () => {
    const malformedData = {
      recommended: true,
      score: 1.5, // out of range
      confidence: 0.95,
      reason: "Test reason",
    };

    const result = validateAgentOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });

  it("rejects data with confidence outside 0-1 range", () => {
    const malformedData = {
      recommended: false,
      score: 0.2,
      confidence: -0.1, // negative
      reason: "Low confidence match",
    };

    const result = validateAgentOutput(malformedData);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
  });

  it("accepts valid false recommendation", () => {
    const validData = {
      recommended: false,
      score: 0.3,
      confidence: 0.9,
      reason: "Insufficient experience level",
    };

    const result = validateAgentOutput(validData);
    expect(result.valid).toBe(true);
  });

  it("accepts boundary score values", () => {
    const validData1 = {
      recommended: true,
      score: 0,
      confidence: 0.5,
      reason: "Minimal qualification match",
    };

    const validData2 = {
      recommended: true,
      score: 1,
      confidence: 1,
      reason: "Perfect match",
    };

    expect(validateAgentOutput(validData1).valid).toBe(true);
    expect(validateAgentOutput(validData2).valid).toBe(true);
  });
});
