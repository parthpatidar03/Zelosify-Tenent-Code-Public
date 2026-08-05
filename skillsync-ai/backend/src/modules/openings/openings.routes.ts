import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { createOpeningHandler, getOpeningHandler, listOpeningsHandler } from "./openings.controller.js";
import { candidatesRouter } from "../candidates/candidates.routes.js";

export const openingsRouter = Router();

openingsRouter.use(authenticate);
openingsRouter.get("/", listOpeningsHandler);
openingsRouter.post("/", requireRole("HIRING_MANAGER"), createOpeningHandler);
openingsRouter.get("/:id", getOpeningHandler);
openingsRouter.use("/:openingId/candidates", candidatesRouter);
