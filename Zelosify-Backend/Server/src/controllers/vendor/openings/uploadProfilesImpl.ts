import type { Response } from "express";
import prisma from "../../../config/prisma/prisma.js";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import { decrypt } from "../../../utils/encryption/encryption.js";
import { FileUploadService } from "../../../services/upload/fileUploadService.js";
import { resolveTenantOpening } from "./resolveTenantOpening.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
  UploadMetadata,
} from "../../../types/typeIndex.js";

const fileUploadService = new FileUploadService();

interface TokenEntry {
  filename: string;
  token: string;
}

interface SucceededItem {
  filename: string;
  profileId: number;
  s3Key: string;
}

interface FailedItem {
  filename: string;
  reason: string;
}

/**
 * POST /api/v1/vendor/openings/:id/profiles/upload
 *
 * Multipart request: binary files under the `files` field (parsed by
 * `uploadConfig` multer middleware in the router) plus a `tokens` text field
 * holding a JSON-encoded array of `{ filename, token }` pairs — the tokens
 * returned by `/presign`. Each file is matched to its token by filename and
 * validated/uploaded INDEPENDENTLY per [Decision 10] (partial upload handling):
 * a bad file in the batch never blocks the others.
 *
 * For each file that validates and uploads successfully, a `HiringProfile` row
 * is created in its own `prisma.$transaction` (status `SUBMITTED`). After the
 * row is committed, the recommendation pipeline is triggered fire-and-forget
 * (never awaited, never blocking this response) — WP-C7 supplies that service.
 */
export async function uploadProfilesImpl(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const openingId = req.params.id;
  const userId = req.user!.id;
  const { tenantId } = tenantScope(req);

  const opening = await resolveTenantOpening(req, openingId);
  if (!opening) {
    res.status(404).json({ status: "error", error: "Opening not found" });
    return;
  }

  const files = (req.files as Express.Multer.File[] | undefined) ?? [];

  let tokenEntries: TokenEntry[] = [];
  try {
    const raw = req.body?.tokens;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) {
      tokenEntries = parsed.filter(
        (t): t is TokenEntry =>
          t && typeof t.filename === "string" && typeof t.token === "string"
      );
    }
  } catch {
    res.status(400).json({
      status: "error",
      error: "`tokens` must be a JSON array of { filename, token }",
    });
    return;
  }

  if (files.length === 0 || tokenEntries.length === 0) {
    res.status(400).json({
      status: "error",
      error: "Both files and matching tokens are required",
    });
    return;
  }

  const succeeded: SucceededItem[] = [];
  const failed: FailedItem[] = [];

  for (const file of files) {
    const tokenEntry = tokenEntries.find(
      (t) => t.filename === file.originalname
    );

    if (!tokenEntry) {
      failed.push({
        filename: file.originalname,
        reason: "No matching upload token for this file",
      });
      continue;
    }

    try {
      // Decrypt to independently verify the token belongs to this tenant/opening
      // before we let FileUploadService relay the bytes to S3.
      const metadata = JSON.parse(
        decrypt(tokenEntry.token)
      ) as UploadMetadata;

      if (metadata.tenantId !== tenantId) {
        failed.push({
          filename: file.originalname,
          reason: "Upload token does not belong to your tenant",
        });
        continue;
      }

      if (!metadata.key.startsWith(`${tenantId}/${openingId}/`)) {
        failed.push({
          filename: file.originalname,
          reason: "Upload token does not belong to this opening",
        });
        continue;
      }

      if (Date.now() > metadata.expiresAt) {
        failed.push({
          filename: file.originalname,
          reason: "Upload token has expired",
        });
        continue;
      }

      const uploadResult = await fileUploadService.uploadFile({
        fileBuffer: file.buffer,
        mimeType: file.mimetype,
        uploadToken: tokenEntry.token,
      });

      if (!uploadResult.success) {
        failed.push({
          filename: file.originalname,
          reason: uploadResult.errorMessage || "Upload failed",
        });
        continue;
      }

      // Each valid file is persisted in its own transaction per [Decision 10] —
      // one bad row can never roll back another vendor's already-saved profile.
      const profile = await prisma.$transaction(async (tx) => {
        return tx.hiringProfile.create({
          data: {
            openingId,
            s3Key: uploadResult.key,
            uploadedBy: userId,
            status: "SUBMITTED",
          },
        });
      });

      succeeded.push({
        filename: file.originalname,
        profileId: profile.id,
        s3Key: profile.s3Key,
      });

      // Fire-and-forget: kick off the AI recommendation pipeline after the
      // transaction has committed. Never awaited — must not block this
      // response. WP-C7 provides this service; using a dynamic import so a
      // not-yet-built module doesn't break this router before C7 lands.
      import("../../../services/recommendation/recommendationService.js")
        .then(({ recommendationService }) => {
          recommendationService.triggerRecommendation(profile.id);
        })
        .catch((err) => {
          console.error(
            "[Vendor Upload] recommendationService not available yet:",
            (err as Error).message
          );
        });
    } catch (error) {
      failed.push({
        filename: file.originalname,
        reason: (error as Error).message || "Invalid upload token",
      });
    }
  }

  res.status(200).json({
    status: "success",
    message: "Upload processed",
    data: { succeeded, failed },
  });
}
