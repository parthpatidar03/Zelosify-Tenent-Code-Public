import type { Response } from "express";
import { tenantScope } from "../../../utils/RBAC/tenantScope.js";
import { decrypt } from "../../../utils/encryption/encryption.js";
import { FilePresignService } from "../../../services/upload/filePresignService.js";
import { resolveTenantOpening } from "./resolveTenantOpening.js";
import type {
  AuthenticatedRequest,
  ApiResponse,
  UploadMetadata,
} from "../../../types/typeIndex.js";

const filePresignService = new FilePresignService();

interface PresignFileInput {
  filename: string;
  contentType?: string;
}

/**
 * POST /api/v1/vendor/openings/:id/profiles/presign
 *
 * Body: `{ files: [{ filename, contentType }] }`.
 *
 * 404s if the opening isn't in the caller's tenant. Reuses the existing
 * `FilePresignService` encrypted-token flow (never a raw S3 URL) — the S3 key
 * is built as `${tenantId}/${openingId}/${Date.now()}_${filename}` via the
 * service's `s3KeyConfig.pathSegments` + `includeTimestamp` options, which is
 * exactly this shape.
 *
 * Each returned token is decrypted once here (server-side only) purely to lift
 * out the resulting `s3Key` string for the response — the token itself, which
 * is what the client actually holds and later echoes back to `/upload`,
 * remains opaque/encrypted.
 */
export async function presignProfilesImpl(
  req: AuthenticatedRequest,
  res: Response<ApiResponse>
): Promise<void> {
  const openingId = req.params.id;
  const { tenantId } = tenantScope(req);

  const opening = await resolveTenantOpening(req, openingId);
  if (!opening) {
    res.status(404).json({ status: "error", error: "Opening not found" });
    return;
  }

  const files: PresignFileInput[] = Array.isArray(req.body?.files)
    ? req.body.files
    : [];

  const filenames = files
    .map((f) => f?.filename)
    .filter((f): f is string => typeof f === "string" && f.length > 0);

  if (filenames.length === 0) {
    res
      .status(400)
      .json({ status: "error", error: "files[] with filename is required" });
    return;
  }

  const uploadTokens = await filePresignService.generateUploadTokens(
    filenames,
    {
      tenantId,
      uploadEndpoint: `/api/v1/vendor/openings/${openingId}/profiles/upload`,
      s3KeyConfig: {
        pathSegments: [tenantId, openingId],
        includeTimestamp: true,
      },
    }
  );

  const data = uploadTokens.map((uploadToken) => {
    const metadata = JSON.parse(
      decrypt(uploadToken.uploadToken)
    ) as UploadMetadata;

    return {
      filename: uploadToken.filename,
      token: uploadToken.uploadToken,
      s3Key: metadata.key,
    };
  });

  res.status(200).json({
    status: "success",
    message: "Presigned upload tokens generated",
    data,
  });
}
