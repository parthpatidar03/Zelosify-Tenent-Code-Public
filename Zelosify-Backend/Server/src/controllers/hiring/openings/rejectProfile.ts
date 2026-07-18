import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { loadOwnedProfile } from "./loadOwnedProfile.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * POST /api/v1/hiring-manager/profiles/:id/reject
 *
 * Loads the profile + its opening, enforces opening.hiringManagerId === req.user.id,
 * then sets status=REJECTED, rejectedBy, rejectedAt in a single transaction.
 */
export async function rejectProfile(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const result = await loadOwnedProfile(req, req.params.id);

  if (!result.ok) {
    res.status(result.statusCode).json({ status: "error", error: result.message });
    return;
  }

  const userId = req.user!.id;
  const { profile } = result;

  const updated = await prisma.$transaction(async (tx) => {
    return tx.hiringProfile.update({
      where: { id: profile.id },
      data: {
        status: "REJECTED",
        rejectedBy: userId,
        rejectedAt: new Date(),
      },
    });
  });

  res.status(200).json({
    status: "success",
    message: "Profile rejected",
    data: {
      id: updated.id,
      status: updated.status,
      rejectedBy: updated.rejectedBy,
      rejectedAt: updated.rejectedAt,
    },
  });
}
