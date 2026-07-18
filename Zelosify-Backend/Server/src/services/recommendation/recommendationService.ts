/**
 * Recommendation Service — the entry point the vendor upload flow calls
 * (fire-and-forget) as soon as a profile is SUBMITTED. See Documentation
 * decision 02-async-processing.md.
 *
 * STATUS: skeleton. The full implementation (WP-C6 Agent Orchestrator + WP-C7)
 * will hand off to the LLM tool-calling pipeline here. Until that lands, this
 * records that a recommendation was requested — so the backend compiles, runs
 * end-to-end, and the upload → trigger path is already fully wired. Replacing
 * the body below with the real `orchestrator.runRecommendation(profileId)` call
 * is all that remains for this file.
 */
export const recommendationService = {
  /**
   * Fire-and-forget: returns immediately. The real async pipeline (WP-C6) will
   * run without blocking the caller, per the async-processing decision.
   */
  triggerRecommendation(profileId: number): void {
    // Structured JSON log (observability requirement, section 8).
    console.log(
      JSON.stringify({
        event: "recommendation.trigger.received",
        profileId,
        status: "pending_pipeline",
        note: "Agent orchestrator (WP-C6) not yet wired",
        timestamp: new Date().toISOString(),
      })
    );

    // TODO (WP-C6/C7): hand off to the orchestrator, fire-and-forget:
    //   import("./orchestrator.js")
    //     .then(({ orchestrator }) => orchestrator.runRecommendation(profileId))
    //     .catch((err) => logEvent("recommendation.uncaught_error", { profileId, error: err.message }));
  },
};
