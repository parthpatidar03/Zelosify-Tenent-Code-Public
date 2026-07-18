import { Router, type RequestHandler } from "express";
import { Role } from "@prisma/client";
import { authenticateUser } from "../../middlewares/auth/authenticateMiddleware.js";
import { requireRole } from "../../middlewares/auth/requireRole.js";
import { uploadConfig } from "../../config/multer/multerConfig.js";
import { listOpenings } from "../../controllers/vendor/openings/listOpenings.js";
import { getOpeningDetail } from "../../controllers/vendor/openings/getOpeningDetail.js";
import { presignProfiles } from "../../controllers/vendor/openings/presignProfiles.js";
import { uploadProfiles } from "../../controllers/vendor/openings/uploadProfiles.js";
import { deleteProfile } from "../../controllers/vendor/openings/deleteProfile.js";
import { previewProfile } from "../../controllers/vendor/openings/previewProfile.js";

/**
 * WP-B1 — Vendor backend APIs.
 *
 * NOT YET mounted anywhere: per the WP-B1 task boundary this file must not
 * edit `src/routers/vendor/vendorRoutes.ts`, `src/controllers/controllers.ts`,
 * or `src/index.ts` — those are wired up by the orchestrator afterward, e.g.
 *   router.use("/openings", openingsRoutes) inside vendorRoutes.ts,
 * which is itself mounted at `/api/v1/vendor` in src/index.ts. Once that's
 * done, the full paths are exactly the ones documented below.
 *
 * Every handler requires `authenticateUser` then `requireRole(Role.IT_VENDOR)`.
 */
const router = Router();

/**
 * GET /api/v1/vendor/openings
 * Paginated (?page=&limit=), tenant-scoped list of openings.
 */
router.get(
  "/openings",
  authenticateUser as RequestHandler,
  requireRole(Role.IT_VENDOR) as RequestHandler,
  listOpenings as RequestHandler
);

/**
 * GET /api/v1/vendor/openings/:id
 * Opening detail + caller's own (non-deleted) uploaded profiles. Never
 * includes AI recommendation fields — see getOpeningDetailImpl.ts.
 */
router.get(
  "/openings/:id",
  authenticateUser as RequestHandler,
  requireRole(Role.IT_VENDOR) as RequestHandler,
  getOpeningDetail as RequestHandler
);

/**
 * POST /api/v1/vendor/openings/:id/profiles/presign
 * Body: { files: [{ filename, contentType }] }
 */
router.post(
  "/openings/:id/profiles/presign",
  authenticateUser as RequestHandler,
  requireRole(Role.IT_VENDOR) as RequestHandler,
  presignProfiles as RequestHandler
);

/**
 * POST /api/v1/vendor/openings/:id/profiles/upload
 * Multipart: `files` (binary, multer) + `tokens` (JSON string field:
 * [{ filename, token }] from /presign).
 */
router.post(
  "/openings/:id/profiles/upload",
  authenticateUser as RequestHandler,
  requireRole(Role.IT_VENDOR) as RequestHandler,
  uploadConfig.array("files") as RequestHandler,
  uploadProfiles as RequestHandler
);

/**
 * DELETE /api/v1/vendor/openings/:id/profiles/:profileId
 * Soft delete, own uploads only.
 */
router.delete(
  "/openings/:id/profiles/:profileId",
  authenticateUser as RequestHandler,
  requireRole(Role.IT_VENDOR) as RequestHandler,
  deleteProfile as RequestHandler
);

/**
 * GET /api/v1/vendor/profiles/:profileId/preview
 * Backend-mediated file preview stream, own uploads only.
 */
router.get(
  "/profiles/:profileId/preview",
  authenticateUser as RequestHandler,
  requireRole(Role.IT_VENDOR) as RequestHandler,
  previewProfile as RequestHandler
);

export default router;
