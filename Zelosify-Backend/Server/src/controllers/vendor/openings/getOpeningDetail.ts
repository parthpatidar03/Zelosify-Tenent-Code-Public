import type { Response } from "express";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import { getOpeningDetailImpl } from "./getOpeningDetailImpl.js";

/**
 * Thin controller for WP-B1 — delegates entirely to `getOpeningDetailImpl`.
 */
export const getOpeningDetail = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await getOpeningDetailImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};
