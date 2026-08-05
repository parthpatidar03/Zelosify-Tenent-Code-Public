import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/AppError.js";
import type { CreateOpeningInput } from "./openings.schema.js";

export async function listOpenings(tenantId: string) {
  return prisma.opening.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { candidates: true } } },
  });
}

export async function createOpening(tenantId: string, ownerId: string, input: CreateOpeningInput) {
  return prisma.opening.create({
    data: { ...input, tenantId, ownerId },
  });
}

// Cross-tenant access resolves as 404, never 403 — never confirm a resource
// exists outside the caller's tenant.
export async function getOpeningOrThrow(tenantId: string, openingId: string) {
  const opening = await prisma.opening.findFirst({ where: { id: openingId, tenantId } });
  if (!opening) throw notFound("Opening not found");
  return opening;
}
