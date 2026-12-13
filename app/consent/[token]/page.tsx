import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashConsentToken } from "@/lib/consent/server";
import { parentActions } from "@/lib/consent/rules";
import { CONSENT_NOTICE } from "@/lib/consent/notice";
import { maskEmail } from "@/lib/auth/mfa";
import { SplitLayout } from "@/components/auth/split-layout";
import { ParentDecision } from "@/components/consent/parent-decision";

// The token in this URL is a credential: keep the page out of search engines
// and out of any cache.
export const metadata: Metadata = { title: "Parent consent · StudyLedger", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS_LINE: Record<string, string> = {
  granted: "You approved this request.",
  declined: "You declined this request. Nothing is stored for your child.",
  withdrawn: "You withdrew consent. Their study data is hidden and nothing new is stored.",
  superseded: "Your child sent a newer request, so this link no longer works. Use the newest email.",
};

export default async function ParentConsentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createAdminClient();

  const { data: rows } = await admin.rpc("parental_consent_lookup", { p_hash: hashConsentToken(token) });
  const req = Array.isArray(rows) ? rows[0] : null;

  if (!req) {
    return (
      <SplitLayout form="lg">
        <span className="u-label">parent consent</span>
        <h1 className="mt-2 text-xl font-bold text-text">This link isn&apos;t valid</h1>
        <p className="mt-2 text-sm text-text-2">
          Check you opened the whole link from the email. If it still fails, ask your child to send a new one.
        </p>
      </SplitLayout>
    );
  }

  const [{ data: child }, { data: profile }] = await Promise.all([
    admin.auth.admin.getUserById(req.user_id),
    admin.from("profiles").select("grade, board, target_exam").eq("id", req.user_id).maybeSingle(),
  ]);
  const childEmail = child?.user?.email ? maskEmail(child.user.email) : "your child";
  const actions = parentActions(req.status, req.expired);

  return (
    <SplitLayout form="lg">
      <span className="u-label">parent consent</span>
      <h1 className="mt-2 text-xl font-bold text-text">Your child asked to use StudyLedger</h1>
      <p className="mt-2 text-sm leading-relaxed text-text-2">
        The account <span className="text-text">{childEmail}</span>
        {profile?.grade ? ` (Class ${profile.grade}${profile.board ? `, ${String(profile.board).toUpperCase()}` : ""})` : ""} says
        it belongs to someone under 18 and named you as their parent or guardian. India&apos;s Digital
        Personal Data Protection Act, 2023 needs your consent before we store their study data.
      </p>

      <section className="mt-6 space-y-4 text-sm leading-relaxed text-text-2">
        <div>
          <span className="u-label">what we store</span>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">{CONSENT_NOTICE.stores.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <div>
          <span className="u-label">what we never do</span>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">{CONSENT_NOTICE.never.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
        <div>
          <span className="u-label">your rights</span>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">{CONSENT_NOTICE.rights.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </section>

      {STATUS_LINE[req.status] && <p className="mt-6 text-sm font-semibold text-text">{STATUS_LINE[req.status]}</p>}
      {req.status === "pending" && req.expired && (
        <p className="mt-6 text-sm font-semibold text-text">
          This link has expired. Ask your child to send a new one from StudyLedger.
        </p>
      )}

      {actions.length > 0 && <ParentDecision token={token} actions={actions} />}

      <p className="mt-8 text-xs text-text-3">
        Full details: <a className="underline" href="/privacy">privacy policy</a>.
      </p>
    </SplitLayout>
  );
}
