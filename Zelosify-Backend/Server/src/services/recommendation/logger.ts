/**
 * Structured JSON logger for the recommendation pipeline (checklist section 8:
 * "Logs must be structured JSON only — no plain text console logs").
 *
 * Every call emits exactly one line of JSON with a consistent shape:
 *   { event, timestamp, ...data }
 *
 * Scoped intentionally to the AI pipeline; the rest of the app keeps its existing
 * console logging (see Documentation/07-structured-logging.md).
 */
export function logEvent(event: string, data: Record<string, unknown> = {}): void {
  console.log(
    JSON.stringify({
      event,
      ...data,
      timestamp: new Date().toISOString(),
    })
  );
}
