/**
 * The feedback box, the parts with no I/O.
 *
 * The same limits are in the table (migration 0023), so these exist to give a
 * student a sentence instead of a database error. Keep the two in step.
 */

/** Long enough for a real complaint, short of an essay. */
export const MAX_FEEDBACK = 1000;
/** Matches the CHECK on feedback.page. */
export const MAX_PAGE = 120;

export type FeedbackInput =
  | { ok: true; message: string; page: string | null }
  | { ok: false; error: string };

export function validateFeedback(
  rawMessage: string | null | undefined,
  rawPage: string | null | undefined,
): FeedbackInput {
  const message = (rawMessage ?? "").trim();
  if (!message) return { ok: false, error: "Write a message first." };
  if (message.length > MAX_FEEDBACK) {
    return { ok: false, error: `Keep it under ${MAX_FEEDBACK} characters.` };
  }
  return { ok: true, message, page: cleanPage(rawPage) };
}

/**
 * Only the path. A query string or a fragment can carry a token (the consent
 * link does), so they are cut off here and refused by the table as well.
 * Anything that is not a plain app path becomes null rather than an error:
 * where the button was pressed is a nicety, the message is the point.
 */
export function cleanPage(raw: string | null | undefined): string | null {
  const path = (raw ?? "").split(/[?#]/)[0].trim();
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.length > MAX_PAGE) return null;
  if (/[\s\\]/.test(path)) return null;
  return path;
}
