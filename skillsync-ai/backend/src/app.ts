import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { openingsRouter } from "./modules/openings/openings.routes.js";
import { candidateStatusRouter } from "./modules/candidates/candidates.routes.js";
import { authenticate } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/api/auth", authRouter);
  app.use("/api/openings", openingsRouter);
  app.use("/api/candidates", authenticate, candidateStatusRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
