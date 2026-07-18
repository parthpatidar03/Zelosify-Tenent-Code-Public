import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import { createStorageService } from "../../../services/storage/storageFactory.js";
import { deriveFilename } from "./deriveFilename.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
} from "../../../types/typeIndex.js";

const storageService = createStorageService();

/**
 * GET /api/v1/vendor/profiles/:profileId/preview
 *
 * Backend-mediated file preview — streams the object from S3 through this
 * server instead of ever handing the caller a raw (even if presigned) S3 URL.
 * Restricted to the profile's own uploader (`uploadedBy === req.user.id`)
 * within the caller's tenant; 404 for anything else so cross-tenant/other-
 * vendor existence is never confirmed.
 */
export async function previewProfileImpl(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const profileId = Number(req.params.profileId);
  const userId = req.user!.id;
  const { tenantId } = tenantScope(req);

  if (!Number.isInteger(profileId)) {
    res.status(400).json({ status: "error", error: "Invalid profile id" });
    return;
  }

  const profile = await prisma.hiringProfile.findFirst({
    where: { id: profileId, isDeleted: false },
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

  try {
    const stream = await storageService.getObjectStream(profile.s3Key);
    const filename = deriveFilename(profile.s3Key);

    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    res.setHeader("Content-Type", "application/octet-stream");

    stream.on("error", (streamError) => {
      console.error("[Vendor Preview] Stream error:", streamError);
      if (!res.headersSent) {
        res
          .status(500)
          .json({ status: "error", error: "Failed to stream file" });
      } else {
        res.end();
      }
    });

    stream.pipe(res);
  } catch (error) {
    console.error("[Vendor Preview] Error fetching object stream:", error);
    res
      .status(500)
      .json({ status: "error", error: "Failed to load file preview" });
  }
}
