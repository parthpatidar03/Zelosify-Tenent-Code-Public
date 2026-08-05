import { Router } from "express";
import { requireRole } from "../../middleware/auth.js";
import {
  listCandidatesHandler,
  submitCandidateHandler,
  updateCandidateStatusHandler,
} from "./candidates.controller.js";

export const candidatesRouter = Router({ mergeParams: true });

candidatesRouter.get("/", listCandidatesHandler);
candidatesRouter.post("/", requireRole("VENDOR"), submitCandidateHandler);

export const candidateStatusRouter = Router();
candidateStatusRouter.patch("/:id/status", requireRole("HIRING_MANAGER"), updateCandidateStatusHandler);
