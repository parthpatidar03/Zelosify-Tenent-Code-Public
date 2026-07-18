import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import type { Opening } from "@prisma/client";

/**
 * Loads an `Opening` scoped to the caller's tenant.
 *
 * Returns `null` if the opening doesn't exist OR belongs to a different tenant —
 * callers must respond 404 in both cases (never a 403 that would confirm the
 * resource exists in another tenant). Every new query that touches `Opening` or
 * `HiringProfile` must filter by tenant per the WP-B1 ground rules.
 */
export async function resolveTenantOpening(
  req: AuthenticatedRequest,
  openingId: string
): Promise<Opening | null> {
  return prisma.opening.findFirst({
    where: { id: openingId, ...tenantScope(req) },
  });
}
