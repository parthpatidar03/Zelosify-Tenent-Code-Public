import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * DELETE /api/v1/vendor/openings/:id/profiles/:profileId
 *
 * Soft delete (`isDeleted: true`). Only allowed when the profile's
 * `uploadedBy === req.user.id` AND its opening is in the caller's tenant —
 * 404 in every other case (wrong tenant, wrong owner, already deleted, or
 * doesn't exist), so a vendor can never distinguish "not yours" from
 * "doesn't exist".
 */
export async function deleteProfileImpl(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const { id: openingId, profileId: profileIdParam } = req.params;
  const userId = req.user!.id;
  const { tenantId } = tenantScope(req);

  const profileId = Number(profileIdParam);
  if (!Number.isInteger(profileId)) {
    res.status(400).json({ status: "error", error: "Invalid profile id" });
    return;
  }

  const profile = await prisma.hiringProfile.findFirst({
    where: { id: profileId, openingId, isDeleted: false },
    include: { opening: true },
  });

  if (
    !profile ||
    profile.opening.tenantId !== tenantId ||
    profile.uploadedBy !== userId
  ) {
    res.status(404).json({ status: "error", error: "Profile not found" });
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.hiringProfile.update({
      where: { id: profile.id },
      data: { isDeleted: true },
    });
  });

  res.status(200).json({
    status: "success",
    message: "Profile deleted",
    data: { id: profile.id },
  });
}
