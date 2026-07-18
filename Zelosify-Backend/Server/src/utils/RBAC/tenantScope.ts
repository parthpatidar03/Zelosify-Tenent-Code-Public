import type { AuthenticatedRequest } from "../../types/typeIndex.js";

/**
 * Returns the tenant filter to spread into every Prisma `where` clause that touches
 * tenant-scoped data (Opening, and — via its opening relation — HiringProfile).
 *
 * Usage keeps tenant isolation visually obvious in code review:
 *   prisma.opening.findMany({ where: { ...tenantScope(req), status: "OPEN" } })
 *   prisma.hiringProfile.findMany({ where: { opening: { ...tenantScope(req) } } })
 *
 * Fails CLOSED: if the authenticated request somehow has no tenant, this throws rather
 * than silently returning an unscoped filter (which would leak across tenants).
 * See Documentation/03-rbac-source-of-truth.md.
 */
export function tenantScope(req: AuthenticatedRequest): { tenantId: string } {
  const tenantId = req.user?.tenant?.tenantId;

  if (!tenantId) {
    throw new Error(
      "tenantScope: missing tenant on authenticated request — refusing to run an unscoped query"
    );
  }

  return { tenantId };
}
