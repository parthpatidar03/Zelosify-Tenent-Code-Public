import type { NextFunction, Request, Response } from "express";
import * as openingsService from "./openings.service.js";
import { createOpeningSchema } from "./openings.schema.js";

export async function listOpeningsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const openings = await openingsService.listOpenings(req.user!.tenantId);
    res.json(openings);
  } catch (err) {
    next(err);
  }
}

export async function createOpeningHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const input = createOpeningSchema.parse(req.body);
    const opening = await openingsService.createOpening(req.user!.tenantId, req.user!.sub, input);
    res.status(201).json(opening);
  } catch (err) {
    next(err);
  }
}

export async function getOpeningHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const opening = await openingsService.getOpeningOrThrow(req.user!.tenantId, req.params.id);
    res.json(opening);
  } catch (err) {
    next(err);
  }
}
