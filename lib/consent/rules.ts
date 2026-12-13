/**
 * Parental consent, the parts with no I/O (so they can be tested).
 *
 * The real gate is in the database, private.consent_satisfied() from
 * migration 0022: under 18 and no granted consent means every study table
 * reads as empty and refuses writes. The pages ask the same question through
 * public.parental_consent_satisfied() so they can show the waiting screen
 * instead of an empty dashboard. This file only holds the rules the forms use.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A parent's address: a plausible email that is not the student's own. */
export function validateGuardianEmail(
  raw: string | null | undefined,
  studentEmail: string | null | undefined,
): { ok: true; value: string } | { ok: false; error: string } {
  const value = (raw ?? "").trim().toLowerCase();
  if (!EMAIL.test(value) || value.length > 254) {
    return { ok: false, error: "Enter your parent's email address." };
  }
  if (studentEmail && value === studentEmail.trim().toLowerCase()) {
    // The whole point is a second person. The same inbox would let a student
    // approve their own request.
    return { ok: false, error: "That's your own email. Enter a parent's or guardian's." };
  }
  return { ok: true, value };
}

/** Where a request stands, as the waiting page explains it. */
export type ConsentState = "none" | "pending" | "granted" | "declined" | "withdrawn";

/** The newest row decides. Rows arrive newest first. */
export function currentConsentState(rows: { status: string }[]): ConsentState {
  const latest = rows[0]?.status;
  if (latest === "pending" || latest === "granted" || latest === "declined" || latest === "withdrawn") {
    return latest;
  }
  // 'superseded' only ever sits behind a newer row, so seeing it first means
  // the newer row is missing: treat as no request.
  return "none";
}

/** What a parent may do from the link, given the request's status. */
export function parentActions(status: string, expired: boolean): ("grant" | "decline" | "withdraw")[] {
  if (status === "pending" && !expired) return ["grant", "decline"];
  if (status === "granted") return ["withdraw"];
  return [];
}
