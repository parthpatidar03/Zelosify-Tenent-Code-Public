import { prisma } from "../../config/prisma.js";
import { emitPipelineEvent } from "../../realtime/socket.js";
import { extractFromResume } from "../scoring/extraction.js";
import { scoreCandidate } from "../scoring/scoringEngine.js";
import type { Opening, PipelineStage } from "@prisma/client";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface TraceStep {
  stage: PipelineStage;
  message: string;
  timestamp: string;
  durationMs: number;
}

/**
 * Fire-and-forget async pipeline — mirrors the "upload response returns
 * before scoring completes" pattern from the source project. The HTTP
 * handler never awaits this; it only awaits the initial QUEUED insert.
 */
export async function runPipeline(candidateId: string, opening: Opening, tenantId: string): Promise<void> {
  const trace: TraceStep[] = [];

  await advance(candidateId, tenantId, "PARSING", "Reading submitted resume text", trace, 700, {});

  const candidateAfterParsing = await prisma.candidate.findUniqueOrThrow({ where: { id: candidateId } });

  const extraction = extractFromResume(candidateAfterParsing.resumeText);
  await advance(candidateId, tenantId, "EXTRACTING", "Extracting skills, experience, and location", trace, 900, {
    extractedSkills: extraction.skills,
    extractedExperienceYears: extraction.experienceYears,
    extractedLocation: extraction.location,
  });

  const result = scoreCandidate({
    requiredSkills: opening.requiredSkills,
    extractedSkills: extraction.skills,
    experienceMin: opening.experienceMin,
    experienceMax: opening.experienceMax,
    openingLocation: opening.location,
    candidateLocation: extraction.location,
    candidateExperienceYears: extraction.experienceYears,
  });

  await advance(candidateId, tenantId, "SCORING", "Computing deterministic weighted match score", trace, 600, {
    skillMatchScore: result.skillMatchScore,
    experienceMatchScore: result.experienceMatchScore,
    locationMatchScore: result.locationMatchScore,
    finalScore: result.finalScore,
    recommendation: result.recommendation,
  });

  await advance(candidateId, tenantId, "DONE", "Pipeline complete", trace, 0, { trace });
}

async function advance(
  candidateId: string,
  tenantId: string,
  stage: PipelineStage,
  message: string,
  trace: TraceStep[],
  delayMs: number,
  data: Record<string, unknown>,
) {
  const step: TraceStep = { stage, message, timestamp: new Date().toISOString(), durationMs: delayMs };
  trace.push(step);

  const candidate = await prisma.candidate.update({
    where: { id: candidateId },
    data: { pipelineStage: stage, ...data },
  });

  emitPipelineEvent(tenantId, "pipeline:update", {
    candidateId,
    openingId: candidate.openingId,
    stage,
    message,
    candidate,
  });

  if (delayMs > 0) await sleep(delayMs);
}
