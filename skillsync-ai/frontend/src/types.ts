export type Role = "HIRING_MANAGER" | "VENDOR";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  tenantId: string;
}

export interface Opening {
  id: string;
  title: string;
  description: string;
  location: string;
  contractType: "W2" | "C2C" | "1099" | "FULL_TIME";
  experienceMin: number;
  experienceMax: number | null;
  requiredSkills: string[];
  createdAt: string;
  _count?: { candidates: number };
}

export type PipelineStage = "QUEUED" | "PARSING" | "EXTRACTING" | "SCORING" | "DONE";
export type CandidateStatus = "SUBMITTED" | "SHORTLISTED" | "REJECTED";
export type Recommendation = "Recommended" | "Borderline" | "Not Recommended";

export interface TraceStep {
  stage: PipelineStage;
  message: string;
  timestamp: string;
  durationMs: number;
}

export interface Candidate {
  id: string;
  name: string;
  openingId: string;
  status: CandidateStatus;
  pipelineStage: PipelineStage;
  createdAt: string;
  resumeText?: string;
  extractedSkills?: string[];
  extractedExperienceYears?: number | null;
  extractedLocation?: string | null;
  skillMatchScore?: number | null;
  experienceMatchScore?: number | null;
  locationMatchScore?: number | null;
  finalScore?: number | null;
  recommendation?: Recommendation | null;
  trace?: TraceStep[] | null;
}

export interface PipelineUpdateEvent {
  candidateId: string;
  openingId: string;
  stage: PipelineStage;
  message: string;
  candidate: Candidate;
}
