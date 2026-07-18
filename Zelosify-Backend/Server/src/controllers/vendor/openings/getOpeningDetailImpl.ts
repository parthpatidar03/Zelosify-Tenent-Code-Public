import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import { deriveFilename } from "./deriveFilename.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

/**
 * GET /api/v1/vendor/openings/:id
 *
 * 404s if the opening isn't in the caller's tenant (tenantScope), never a 403
 * that would confirm a cross-tenant id exists.
 *
 * CRITICAL RBAC RULE: an IT_VENDOR must never see AI recommendation data. The
 * profile list below is built with an explicit Prisma `select` that lists only
 * non-AI fields — `recommended`, `recommendationScore`, `recommendationReason`,
 * `recommendationConfidence`, `recommendationLatencyMs`, `recommendationVersion`,
 * `recommendedAt`, `recommendationTrace` are never selected, so those keys are
 * ABSENT from the response object, not merely `null`.
 *
 * The profiles list is further scoped to the caller's OWN uploads
 * (uploadedBy === req.user.id) and excludes soft-deleted rows — a vendor never
 * sees another vendor's uploads for the same opening.
 */
export async function getOpeningDetailImpl(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const openingId = req.params.id;
  const userId = req.user!.id;

  const opening = await prisma.opening.findFirst({
    where: { id: openingId, ...tenantScope(req) },
    select: {
      id: true,
      title: true,
      description: true,
      location: true,
      contractType: true,
      experienceMin: true,
      experienceMax: true,
      requiredSkills: true,
      postedDate: true,
      expectedCompletionDate: true,
      actionDate: true,
      status: true,
      hiringManager: {
        select: { firstName: true, lastName: true },
      },
    },
  });

  if (!opening) {
    res.status(404).json({ status: "error", error: "Opening not found" });
    return;
  }

  const [profilesCount, ownProfiles] = await Promise.all([
    prisma.hiringProfile.count({
      where: { openingId: opening.id, isDeleted: false },
    }),
    // Non-AI fields ONLY — see the CRITICAL RBAC note above.
    prisma.hiringProfile.findMany({
      where: {
        openingId: opening.id,
        uploadedBy: userId,
        isDeleted: false,
      },
      select: {
        id: true,
        s3Key: true,
        submittedAt: true,
        status: true,
      },
      orderBy: { submittedAt: "desc" },
    }),
  ]);

  const { hiringManager, ...openingFields } = opening;

  res.status(200).json({
    status: "success",
    message: "Opening fetched successfully",
    data: {
      ...openingFields,
      hiringManagerName: `${hiringManager.firstName ?? ""} ${
        hiringManager.lastName ?? ""
      }`.trim(),
      profilesCount,
      myProfiles: ownProfiles.map((profile) => ({
        id: profile.id,
        filename: deriveFilename(profile.s3Key),
        submittedAt: profile.submittedAt,
        status: profile.status,
      })),
    },
  });
}
