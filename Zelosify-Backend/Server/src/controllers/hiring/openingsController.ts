import type { Response } from "express";
import type { AuthenticatedRequest } from "../../types/typeIndex.js";
import { getOpenings as getOpeningsImpl } from "./openings/getOpenings.js";
import { getOpeningProfiles as getOpeningProfilesImpl } from "./openings/getOpeningProfiles.js";
import { shortlistProfile as shortlistProfileImpl } from "./openings/shortlistProfile.js";
import { rejectProfile as rejectProfileImpl } from "./openings/rejectProfile.js";

/**
 * Thin controllers for WP-B2 (Hiring Manager backend APIs).
 * Each handler parses nothing itself and contains zero business logic — it
 * delegates entirely to its `*Impl` function and only catches unexpected errors.
 */

export const getOpenings = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await getOpeningsImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};

export const getOpeningProfiles = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await getOpeningProfilesImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};

export const shortlistProfile = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await shortlistProfileImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};

export const rejectProfile = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    await rejectProfileImpl(req, res);
  } catch (error) {
    res.status(500).json({
      status: "error",
      error: "Internal server error",
      details: (error as Error).message,
    });
  }
};
