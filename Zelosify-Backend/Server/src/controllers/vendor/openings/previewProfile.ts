import type { Response } from "express";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import { previewProfileImpl } from "./previewProfileImpl.js";

/**
 * Thin controller for WP-B1 — delegates entirely to `previewProfileImpl`.
 */
export const previewProfile = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await previewProfileImpl(req, res);
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({
        status: "error",
        error: "Internal server error",
        details: (error as Error).message,
      });
    }
  }
};
