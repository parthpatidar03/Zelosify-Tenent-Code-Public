import type { Response } from "express";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import { uploadProfilesImpl } from "./uploadProfilesImpl.js";

/**
 * Thin controller for WP-B1 — delegates entirely to `uploadProfilesImpl`.
 * Expects `uploadConfig.array("files")` (multer) to have already run as route
 * middleware so `req.files` is populated.
 */
export const uploadProfiles = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await uploadProfilesImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};
