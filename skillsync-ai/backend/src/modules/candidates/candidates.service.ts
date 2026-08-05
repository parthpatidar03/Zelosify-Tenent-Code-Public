import { prisma } from "../../config/prisma.js";
import { getOpeningOrThrow } from "../openings/openings.service.js";
import { runPipeline } from "./pipeline.js";
import { notFound } from "../../utils/AppError.js";
import type { Role } from "@prisma/client";
import type { SubmitCandidateInput, UpdateStatusInput } from "./candidates.schema.js";

const VENDOR_SAFE_SELECT = {
  id: true,
  name: true,
  status: true,
  pipelineStage: true,
  createdAt: true,
  openingId: true,
} as const;

export async function submitCandidate(
  tenantId: string,
  openingId: string,
  submittedById: string,
  input: SubmitCandidateInput,
) {
  const opening = await getOpeningOrThrow(tenantId, openingId);

  const candidate = await prisma.candidate.create({
    data: {
      name: input.name,
      resumeText: input.resumeText,
      openingId: opening.id,
      submittedById,
    },
  });

  // Fire-and-forget: the API responds as soon as the row exists; scoring
  // runs out-of-band and pushes updates over the socket.
  void runPipeline(candidate.id, opening, tenantId);

  return candidate;
}

export async function listCandidates(tenantId: string, openingId: string, role: Role, userId: string) {
  await getOpeningOrThrow(tenantId, openingId);

  if (role === "HIRING_MANAGER") {
    return prisma.candidate.findMany({ where: { openingId }, orderBy: { createdAt: "desc" } });
  }

  // Vendors only ever see their own submissions, and never the AI fields —
  // the select shape structurally excludes them rather than filtering later.
  return prisma.candidate.findMany({
    where: { openingId, submittedById: userId },
    orderBy: { createdAt: "desc" },
    select: VENDOR_SAFE_SELECT,
  });
}

export async function updateCandidateStatus(tenantId: string, candidateId: string, input: UpdateStatusInput) {
  const candidate = await prisma.candidate.findFirst({
    where: { id: candidateId, opening: { tenantId } },
  });
  if (!candidate) throw notFound("Candidate not found");

  return prisma.candidate.update({ where: { id: candidateId }, data: { status: input.status } });
}
