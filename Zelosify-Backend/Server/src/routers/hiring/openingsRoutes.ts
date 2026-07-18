import { Router, type RequestHandler } from "express";
import { Role } from "@prisma/client";
import { authenticateUser } from "../../middlewares/auth/authenticateMiddleware.js";
import { requireRole } from "../../middlewares/auth/requireRole.js";
import {
  getOpenings,
  getOpeningProfiles,
  shortlistProfile,
  rejectProfile,
} from "../../controllers/hiring/openingsController.js";

const router = Router();

/**
 * =============================================================================
 * HIRING MANAGER ROUTES — OPENINGS & PROFILES (WP-B2)
 * =============================================================================
 *
 * Sibling router to the existing `hiringManagerRoutes.ts` (which only mounts
 * a placeholder `GET /`). This file is a NEW file per the WP-B2 scope and is
 * intended to be mounted at the same base path, `/api/v1/hiring-manager`,
 * alongside the existing router — the route paths below don't collide with
 * the existing `/` route, so both routers can coexist on the same prefix.
 *
 * NOTE: `src/index.ts` is not edited by this WP (out of scope). The orchestrator
 * must add, near the existing hiring-manager mount:
 *
 *   import hiringManagerOpeningsRoutes from "./routers/hiring/openingsRoutes.js";
 *   ...
 *   app.use("/api/v1/hiring-manager", hiringManagerOpeningsRoutes);
 */

router.get(
  "/openings",
  authenticateUser as RequestHandler,
  requireRole(Role.HIRING_MANAGER) as RequestHandler,
  getOpenings as RequestHandler
);

router.get(
  "/openings/:id/profiles",
  authenticateUser as RequestHandler,
  requireRole(Role.HIRING_MANAGER) as RequestHandler,
  getOpeningProfiles as RequestHandler
);

router.post(
  "/profiles/:id/shortlist",
  authenticateUser as RequestHandler,
  requireRole(Role.HIRING_MANAGER) as RequestHandler,
  shortlistProfile as RequestHandler
);

router.post(
  "/profiles/:id/reject",
  authenticateUser as RequestHandler,
  requireRole(Role.HIRING_MANAGER) as RequestHandler,
  rejectProfile as RequestHandler
);

export default router;
