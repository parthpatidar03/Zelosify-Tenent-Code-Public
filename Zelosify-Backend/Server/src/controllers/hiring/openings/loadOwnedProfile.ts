import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import type { HiringProfile, Opening } from "@prisma/client";

export type OwnedProfileResult =
  | { ok: true; profile: HiringProfile & { opening: Opening } }
  | { ok: false; statusCode: 400 | 404 | 403; message: string };

/**
 * Shared ownership-check loader used by both the shortlist and reject actions.
 *
 * Loads the profile together with its opening, verifies:
 *  1. the profile exists, isn't soft-deleted, and its opening belongs to the
 *     caller's tenant (tenantScope) — otherwise 404 (never confirm cross-tenant existence)
 *  2. opening.hiringManagerId === req.user.id — otherwise 403
 *     (mandatory ownership rule, distinct from tenant match — checklist section 3)
 */
export async function loadOwnedProfile(
  req: AuthenticatedRequest,
  profileIdParam: string
): Promise<OwnedProfileResult> {
  const profileId = Number(profileIdParam);

  if (!Number.isInteger(profileId)) {
    return { ok: false, statusCode: 400, message: "Invalid profile id" };
  }

  const { tenantId } = tenantScope(req);

  const profile = await prisma.hiringProfile.findUnique({
    where: { id: profileId },
    include: { opening: true },
  });

  if (!profile || profile.isDeleted || profile.opening.tenantId !== tenantId) {
    return { ok: false, statusCode: 404, message: "Profile not found" };
  }

  if (profile.opening.hiringManagerId !== req.user!.id) {
    return {
      ok: false,
      statusCode: 403,
      message: "Forbidden: you do not own this opening",
    };
  }

  return { ok: true, profile };
}
