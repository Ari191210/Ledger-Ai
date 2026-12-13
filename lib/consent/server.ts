import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { maskEmail } from "@/lib/auth/mfa";

/**
 * Parental consent, the server half: making links, emailing them, and asking
 * the database whether this signed-in student may use the app yet.
 */

/** 32 random bytes as a URL-safe string. This is what the parent's link holds. */
export function newConsentToken(): string {
  return randomBytes(32).toString("base64url");
}

/** What the database stores instead of the token. A plain SHA-256 is enough
 *  here (unlike a six-digit code): 256 bits of randomness cannot be guessed
 *  from its hash. */
export function hashConsentToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** The site the link should open. Never taken from the request's Host header,
 *  which a caller controls. Production is the real domain; a preview links to
 *  its own deployment so the flow can be tested there. */
export function siteOrigin(): string {
  if (process.env.VERCEL_ENV === "production") return "https://studyledger.in";
  const host = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (host) return `https://${host}`;
  return "http://localhost:3000";
}

type Client = { rpc(fn: "parental_consent_satisfied"): PromiseLike<{ data: unknown; error: unknown }> };

/** May this signed-in student's data be processed? If the database cannot be
 *  asked, the answer is no: a lock that opens when the check fails is not one. */
export async function consentSatisfied(supabase: Client): Promise<boolean> {
  const { data, error } = await supabase.rpc("parental_consent_satisfied");
  if (error) return false;
  return data === true;
}

function consentEmail(studentEmail: string, link: string): { subject: string; text: string; html: string } {
  const who = maskEmail(studentEmail);
  const subject = "Your child asked to use StudyLedger";
  const lines = [
    `Someone signing up to StudyLedger with the email ${who} said they are under 18 and gave your address as their parent or guardian.`,
    "StudyLedger is a study tracker for school and entrance-exam students. Indian law (the Digital Personal Data Protection Act, 2023) needs a parent's consent before we store a child's study data.",
    "Open this link to see exactly what we store and to approve or decline:",
    link,
    "The link works for 7 days. If you don't recognise this, ignore this email and nothing will be stored.",
    "StudyLedger, New Delhi · hello@studyledger.in",
  ];
  const text = lines.join("\n\n");
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.55;color:#191918;max-width:520px">
<p>${esc(lines[0])}</p>
<p>${esc(lines[1])}</p>
<p>${esc(lines[2])}</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#191918;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:600">Review and decide</a></p>
<p style="color:#6b6a65;word-break:break-all">${esc(link)}</p>
<p style="color:#6b6a65">${esc(lines[4])}</p>
<p style="color:#6b6a65">${esc(lines[5])}</p>
</div>`;
  return { subject, text, html };
}

async function sendConsentEmail(to: string, studentEmail: string, link: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("[consent] RESEND_API_KEY is not set");
    return false;
  }
  const { subject, text, html } = consentEmail(studentEmail, link);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "StudyLedger <hello@studyledger.in>", to: [to], subject, text, html }),
  }).catch((e) => {
    console.error("[consent] Resend unreachable:", e instanceof Error ? e.message : e);
    return null;
  });
  if (res && !res.ok) {
    console.error(`[consent] Resend refused (${res.status}):`, (await res.text().catch(() => "")).slice(0, 300));
  }
  return !!res?.ok;
}

export type IssueResult = { ok: true } | { error: string };

/** Record a new request and email the parent. Rate limited in the database. */
export async function requestParentalConsent(
  userId: string,
  studentEmail: string,
  guardianEmail: string,
): Promise<IssueResult> {
  const token = newConsentToken();
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("parental_consent_issue", {
    p_user: userId,
    p_email: guardianEmail,
    p_hash: hashConsentToken(token),
  });
  if (error) return { error: "Couldn't create the request. Try again in a minute." };
  if (data === "already_granted") return { ok: true };
  if (data === "too_soon") return { error: "We sent one less than a minute ago. Wait a minute, then resend." };
  if (data === "too_many") return { error: "That's five requests today. Try again tomorrow." };
  if (data !== "ok") return { error: "Couldn't create the request. Try again in a minute." };

  const link = `${siteOrigin()}/consent/${token}`;
  if (!(await sendConsentEmail(guardianEmail, studentEmail, link))) {
    return { error: "Couldn't send the email. Wait a minute, then resend." };
  }
  return { ok: true };
}
