import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import { deriveFilename } from "./deriveFilename.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * GET /api/v1/hiring-manager/openings/:id/profiles
 *
 * Loads the opening FIRST, and returns 403 unless opening.hiringManagerId === req.user.id
 * (this ownership rule is mandatory and distinct from tenant match — checklist section 3).
 * Tenant match is checked first via tenantScope so a cross-tenant id returns 404, never
 * leaking whether the resource exists in another tenant.
 *
 * Hiring managers ARE allowed to see AI recommendation fields.
 */
export async function getOpeningProfiles(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const userId = req.user!.id;
  const openingId = req.params.id;

  const opening = await prisma.opening.findFirst({
    where: { id: openingId, ...tenantScope(req) },
  });

  if (!opening) {
    res.status(404).json({ status: "error", error: "Opening not found" });
    return;
  }

  if (opening.hiringManagerId !== userId) {
    res.status(403).json({
      status: "error",
      error: "Forbidden: you do not own this opening",
    });
    return;
  }

  const profiles = await prisma.hiringProfile.findMany({
    where: { openingId: opening.id, isDeleted: false },
    orderBy: { submittedAt: "desc" },
  });

  const profileData = profiles.map((profile) => ({
    id: profile.id,
    filename: deriveFilename(profile.s3Key),
    submittedAt: profile.submittedAt,
    status: profile.status,
    recommended: profile.recommended,
    recommendationScore: profile.recommendationScore,
    recommendationConfidence: profile.recommendationConfidence,
    recommendationReason: profile.recommendationReason,
    recommendationLatencyMs: profile.recommendationLatencyMs,
  }));

  res.status(200).json({
    status: "success",
    message: "Profiles fetched successfully",
    data: {
      // Small opening summary so the frontend can show context (title,
      // location, etc.) without a second round-trip.
      opening: {
        id: opening.id,
        title: opening.title,
        location: opening.location,
        contractType: opening.contractType,
        experienceMin: opening.experienceMin,
        experienceMax: opening.experienceMax,
      },
      profiles: profileData,
    },
  });
}
