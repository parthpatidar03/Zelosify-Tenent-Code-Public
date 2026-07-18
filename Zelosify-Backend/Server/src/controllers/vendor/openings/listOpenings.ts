import type { Response } from "express";
import type { AuthenticatedRequest } from "../../../types/typeIndex.js";
import { listOpeningsImpl } from "./listOpeningsImpl.js";

/**
 * Thin controller for WP-B1 — parses nothing itself, contains zero business
 * logic, delegates entirely to `listOpeningsImpl` and only catches unexpected
 * errors.
 */
export const listOpenings = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await listOpeningsImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};
