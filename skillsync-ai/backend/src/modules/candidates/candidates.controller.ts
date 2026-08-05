import type { NextFunction, Request, Response } from "express";
import * as candidatesService from "./candidates.service.js";
import { submitCandidateSchema, updateStatusSchema } from "./candidates.schema.js";

export async function submitCandidateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const input = submitCandidateSchema.parse(req.body);
    const candidate = await candidatesService.submitCandidate(
      req.user!.tenantId,
      req.params.openingId,
      req.user!.sub,
      input,
    );
    res.status(202).json(candidate);
  } catch (err) {
    next(err);
  }
}

export async function listCandidatesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const candidates = await candidatesService.listCandidates(
      req.user!.tenantId,
      req.params.openingId,
      req.user!.role,
      req.user!.sub,
    );
    res.json(candidates);
  } catch (err) {
    next(err);
  }
}

export async function updateCandidateStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const input = updateStatusSchema.parse(req.body);
    const candidate = await candidatesService.updateCandidateStatus(req.user!.tenantId, req.params.id, input);
    res.json(candidate);
  } catch (err) {
    next(err);
  }
}
