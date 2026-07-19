import { orchestrator } from "./orchestrator.js";
import { logEvent } from "./logger.js";

/**
 * Recommendation Service — the entry point the vendor upload flow calls
 * (fire-and-forget) as soon as a profile is SUBMITTED. See Documentation
 * decision 02-async-processing.md.
 *
 * The upload request has already responded by the time this runs; the pipeline
 * executes in the background (in-process) and must never block the caller.
 */
export const recommendationService = {
  /**
   * Fire-and-forget: returns immediately. The orchestrator runs the full LLM
   * tool-calling pipeline asynchronously. Any uncaught error is logged (as
   * structured JSON) and swallowed so a background failure can never crash the
   * server or affect the already-sent upload response.
   */
  triggerRecommendation(profileId: number): void {
    orchestrator
      .runRecommendation(profileId)
      .catch((err) =>
        logEvent("recommendation.uncaught_error", {
          profileId,
          error: (err as Error).message,
        })
      );
  },
};
