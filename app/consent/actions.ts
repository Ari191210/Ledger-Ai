"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashConsentToken } from "@/lib/consent/server";
import { CONSENT_NOTICE_VERSION } from "@/lib/consent/notice";

type Decision = "granted" | "declined" | "withdrawn";
const DECISIONS: readonly Decision[] = ["granted", "declined", "withdrawn"];

/**
 * A parent's answer, from the link in their email. No sign-in: the link is
 * the credential, so the token is checked by the database and nothing the
 * form sends beyond it and the decision is trusted.
 */
export async function respondConsent(
  token: string,
  decision: Decision,
): Promise<{ ok: true } | { error: string }> {
  if (!DECISIONS.includes(decision) || typeof token !== "string" || token.length < 20 || token.length > 100) {
    return { error: "This link isn't valid." };
  }

  const h = await headers();
  // Evidence of what the parent saw and when, for a regulator. Only the
  // browser's own description of itself, no IP address: the timestamp and the
  // notice version are what matter, and storing less is the point of the Act.
  const evidence = {
    at: new Date().toISOString(),
    method: "email_link",
    notice_version: CONSENT_NOTICE_VERSION,
    user_agent: (h.get("user-agent") ?? "").slice(0, 300),
  };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("parental_consent_respond", {
    p_hash: hashConsentToken(token),
    p_decision: decision,
    p_evidence: evidence,
  });
  if (error) return { error: "Something went wrong. Try again in a minute." };

  const messages: Record<string, string> = {
    none: "This link isn't valid.",
    expired: "This link has expired. Ask your child to send a new one from StudyLedger.",
    not_pending: "This request has already been answered.",
    not_granted: "There is no consent to withdraw on this link.",
  };
  if (data !== "ok") return { error: messages[String(data)] ?? "Something went wrong." };

  revalidatePath(`/consent/${token}`);
  return { ok: true };
}
