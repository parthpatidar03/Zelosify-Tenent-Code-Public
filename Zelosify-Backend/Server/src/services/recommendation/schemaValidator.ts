/**
 * Schema Validator
 *
 * Uses ajv for JSON Schema validation across recommendation pipeline boundaries.
 * Validates:
 * 1. Resume extraction structured output
 * 2. Feature vector
 * 3. Scoring engine output
 * 4. Final agent recommendation output
 */

import Ajv, { JSONSchemaType } from "ajv";

const ajv = new Ajv();

// ============================================================================
// Schema 1: Resume Extraction Output
// ============================================================================

interface ResumeExtraction {
  experienceYears: number;
  skills: string[];
  normalizedSkills: string[];
  location: string;
  education: string[];
  keywords: string[];
}

const resumeExtractionSchema: JSONSchemaType<ResumeExtraction> = {
  type: "object",
  properties: {
    experienceYears: { type: "number" },
    skills: {
      type: "array",
      items: { type: "string" },
    },
    normalizedSkills: {
      type: "array",
      items: { type: "string" },
    },
    location: { type: "string" },
    education: {
      type: "array",
      items: { type: "string" },
    },
    keywords: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: [
    "experienceYears",
    "skills",
    "normalizedSkills",
    "location",
    "education",
    "keywords",
  ],
  additionalProperties: false,
};

const validateResumeExtractionFn = ajv.compile(resumeExtractionSchema);

/**
 * Validates resume extraction structured output
 * @param data - Data to validate
 * @returns Validation result with errors if invalid
 */
export function validateResumeExtraction(
  data: unknown
): { valid: boolean; errors?: string[] } {
  const valid = validateResumeExtractionFn(data);
  if (!valid) {
    return {
      valid: false,
      errors: validateResumeExtractionFn.errors?.map(
        (err) => `${err.instancePath || "root"}: ${err.message}`
      ),
    };
  }
  return { valid: true };
}

// ============================================================================
// Schema 2: Feature Vector
// ============================================================================

interface FeatureVector {
  experienceYears: number;
  skills: string[];
  location: string;
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
}

const featureVectorSchema: JSONSchemaType<FeatureVector> = {
  type: "object",
  properties: {
    experienceYears: { type: "number" },
    skills: {
      type: "array",
      items: { type: "string" },
    },
    location: { type: "string" },
    skillMatchScore: { type: "number" },
    experienceMatchScore: { type: "number" },
    locationMatchScore: { type: "number" },
  },
  required: [
    "experienceYears",
    "skills",
    "location",
    "skillMatchScore",
    "experienceMatchScore",
    "locationMatchScore",
  ],
  additionalProperties: false,
};

const validateFeatureVectorFn = ajv.compile(featureVectorSchema);

/**
 * Validates feature vector schema
 * @param data - Data to validate
 * @returns Validation result with errors if invalid
 */
export function validateFeatureVector(
  data: unknown
): { valid: boolean; errors?: string[] } {
  const valid = validateFeatureVectorFn(data);
  if (!valid) {
    return {
      valid: false,
      errors: validateFeatureVectorFn.errors?.map(
        (err) => `${err.instancePath || "root"}: ${err.message}`
      ),
    };
  }
  return { valid: true };
}

// ============================================================================
// Schema 3: Scoring Engine Output
// ============================================================================

interface ScoringOutput {
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
  finalScore: number;
}

const scoringOutputSchema: JSONSchemaType<ScoringOutput> = {
  type: "object",
  properties: {
    skillMatchScore: { type: "number", minimum: 0, maximum: 1 },
    experienceMatchScore: { type: "number", minimum: 0, maximum: 1 },
    locationMatchScore: { type: "number", minimum: 0, maximum: 1 },
    finalScore: { type: "number", minimum: 0, maximum: 1 },
  },
  required: [
    "skillMatchScore",
    "experienceMatchScore",
    "locationMatchScore",
    "finalScore",
  ],
  additionalProperties: false,
};

const validateScoringOutputFn = ajv.compile(scoringOutputSchema);

/**
 * Validates scoring engine output schema
 * @param data - Data to validate
 * @returns Validation result with errors if invalid
 */
export function validateScoringOutput(
  data: unknown
): { valid: boolean; errors?: string[] } {
  const valid = validateScoringOutputFn(data);
  if (!valid) {
    return {
      valid: false,
      errors: validateScoringOutputFn.errors?.map(
        (err) => `${err.instancePath || "root"}: ${err.message}`
      ),
    };
  }
  return { valid: true };
}

// ============================================================================
// Schema 4: Agent Final Output
// ============================================================================

interface AgentOutput {
  recommended: boolean;
  score: number;
  confidence: number;
  reason: string;
}

const agentOutputSchema: JSONSchemaType<AgentOutput> = {
  type: "object",
  properties: {
    recommended: { type: "boolean" },
    score: { type: "number", minimum: 0, maximum: 1 },
    confidence: { type: "number", minimum: 0, maximum: 1 },
    reason: { type: "string", minLength: 1 },
  },
  required: ["recommended", "score", "confidence", "reason"],
  additionalProperties: false,
};

const validateAgentOutputFn = ajv.compile(agentOutputSchema);

/**
 * Validates final agent output schema
 * @param data - Data to validate
 * @returns Validation result with errors if invalid
 */
export function validateAgentOutput(
  data: unknown
): { valid: boolean; errors?: string[] } {
  const valid = validateAgentOutputFn(data);
  if (!valid) {
    return {
      valid: false,
      errors: validateAgentOutputFn.errors?.map(
        (err) => `${err.instancePath || "root"}: ${err.message}`
      ),
    };
  }
  return { valid: true };
}
