"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { resendConsent } from "@/app/onboard/consent/actions";
import type { ConsentState } from "@/lib/consent/rules";

const HEADLINE: Record<ConsentState, string> = {
  none: "Ask a parent to approve",
  pending: "Waiting for your parent",
  granted: "Approved",
  declined: "Your parent said no",
  withdrawn: "Your parent withdrew consent",
};

const BODY: Record<ConsentState, string> = {
  none: "We couldn't send the request. Enter a parent's or guardian's email and we'll send them a link.",
  pending:
    "We emailed them a link. Once they approve, this page opens your ledger by itself, so you can leave it open. Ask them to check spam if it hasn't arrived.",
  granted: "You're in.",
  declined:
    "We won't store your study data. If that was a mistake, they can approve a new request, or you can ask another parent or guardian.",
  withdrawn:
    "Your study data is hidden and nothing new is stored. A parent can approve a new request to turn it back on.",
};

export function ConsentWait({
  state,
  sentToMasked,
  requestedAt,
}: {
  state: ConsentState;
  sentToMasked: string;
  requestedAt: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  // Check by itself while waiting. The usual path is: the student goes to
  // WhatsApp to tell a parent, the parent taps Approve, the student comes back.
  // Coming back (tab visible again) re-checks at once, and a quiet poll covers a
  // phone left open on this page. The server redirects on its own once the
  // database says yes, so a refresh is all it takes.
  useEffect(() => {
    if (state !== "pending") return;
    const check = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = window.setInterval(check, 20_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [state, router]);

  function send() {
    setMsg(null);
    start(async () => {
      const res = await resendConsent(email);
      if ("error" in res) setMsg({ ok: false, text: res.error });
      else {
        setMsg({ ok: true, text: "Sent. Ask them to open the email." });
        setEmail("");
        router.refresh();
      }
    });
  }

  return (
    <div>
      <span className="u-label">parent consent</span>
      <h1 className="mt-2 text-xl font-bold text-text">{HEADLINE[state]}</h1>
      <p className="mt-2 text-sm leading-relaxed text-text-2">{BODY[state]}</p>

      {sentToMasked && state === "pending" && (
        <p className="u-mono mt-4 text-2xs text-text-3">
          sent to {sentToMasked}
          {requestedAt ? ` · ${new Date(requestedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}` : ""}
        </p>
      )}

      <div className="mt-6 flex gap-2">
        <Button variant="secondary" onClick={() => router.refresh()} disabled={pending}>
          Check again
        </Button>
      </div>

      <div className="mt-8 border-t border-border pt-5">
        <label className="block">
          <span className="u-label">
            {state === "pending" ? "resend, or send to a different parent" : "parent or guardian's email"}
          </span>
          <input
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="parent@example.com"
            className="mt-1.5 w-full rounded-md border border-border-2 bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
        </label>
        {msg && (
          <p role="alert" className={`mt-3 text-xs ${msg.ok ? "text-text-2" : "text-negative"}`}>
            {msg.text}
          </p>
        )}
        <Button onClick={send} disabled={!email.trim() || pending} className="mt-3 w-full">
          {pending ? "Sending…" : "Send the link"}
        </Button>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-text-3">
        Until a parent approves, StudyLedger keeps only your sign-in, your grade, board,
        exam and date of birth, and the parent&apos;s email you gave. To delete those,
        write to hello@studyledger.in from this account&apos;s email.
      </p>
    </div>
  );
}
