import type { Response } from "express";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import { deleteProfileImpl } from "./deleteProfileImpl.js";

/**
 * Thin controller for WP-B1 — delegates entirely to `deleteProfileImpl`.
 */
export const deleteProfile = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await deleteProfileImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};
