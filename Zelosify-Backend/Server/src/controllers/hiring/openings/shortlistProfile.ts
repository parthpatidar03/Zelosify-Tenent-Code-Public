import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { loadOwnedProfile } from "./loadOwnedProfile.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * POST /api/v1/hiring-manager/profiles/:id/shortlist
 *
 * Loads the profile + its opening, enforces opening.hiringManagerId === req.user.id,
 * then sets status=SHORTLISTED, shortlistedBy, shortlistedAt in a single transaction.
 */
export async function shortlistProfile(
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
        status: "SHORTLISTED",
        shortlistedBy: userId,
        shortlistedAt: new Date(),
      },
    });
  });

  res.status(200).json({
    status: "success",
    message: "Profile shortlisted",
    data: {
      id: updated.id,
      status: updated.status,
      shortlistedBy: updated.shortlistedBy,
      shortlistedAt: updated.shortlistedAt,
    },
  });
}
