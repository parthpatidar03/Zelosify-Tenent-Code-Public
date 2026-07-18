import type { Response } from "express";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import { presignProfilesImpl } from "./presignProfilesImpl.js";

/**
 * Thin controller for WP-B1 — delegates entirely to `presignProfilesImpl`.
 */
export const presignProfiles = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await presignProfilesImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};
