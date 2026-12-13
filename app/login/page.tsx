"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { BREACHED_MESSAGE, MIN_PASSWORD_LENGTH, isBreachedPassword, passwordProblem } from "@/lib/auth/password";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { SplitLayout } from "@/components/auth/split-layout";
import { safeNext } from "@/lib/safe-next";
import { GoogleButton, GOOGLE_AUTH_ENABLED } from "@/components/auth/google-button";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  // Same guard as the auth callback: this value reaches router.push and is
  // handed to Supabase as the post-confirmation destination.
  const next = safeNext(params.get("next"), typeof window === "undefined" ? "https://studyledger.in" : window.location.origin);

  const [mode, setMode] = useState<"signin" | "signup">(
    params.get("mode") === "signup" ? "signup" : "signin",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Set once sign-up succeeds. The form is replaced by a "check your inbox"
  // panel: it used to flip back to Sign in with an 11px note above the button,
  // which read as "now sign in", and signing in before confirming fails.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState<"idle" | "busy" | "done" | "error">("idle");

  const confirmRedirect = () =>
    `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function resend() {
    if (!sentTo || resent === "busy") return;
    setResent("busy");
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: sentTo,
      options: { emailRedirectTo: confirmRedirect() },
    });
    setResent(error ? "error" : "done");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    const supabase = createClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErr(error.message);
        setBusy(false);
        return;
      }
      router.push(next);
      router.refresh();
    } else {
      // new passwords only: the rules and the breach check never run on sign-in
      const problem = passwordProblem(password, email) ?? ((await isBreachedPassword(password)) ? BREACHED_MESSAGE : null);
      if (problem) {
        setErr(problem);
        setBusy(false);
        return;
      }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: confirmRedirect(),
        },
      });
      if (error) {
        setErr(error.message);
        setBusy(false);
        return;
      }
      setSentTo(email);
      setPassword("");
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div>
        <div className="mb-8 flex items-center gap-2 lg:hidden">
          <span className="u-led" />
          <span className="u-brand text-lg text-text">StudyLedger</span>
        </div>
        <span className="u-label">sign up · one more step</span>
        <h1 className="mt-2 text-xl font-bold text-text">Check your inbox</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-2">
          We sent a link to <span className="font-semibold text-text">{sentTo}</span>. Open it
          on this phone and you go straight to setup. No need to sign in again.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-text-3">
          Not there in a minute? Check spam and promotions.
        </p>
        <Button
          variant="secondary"
          size="lg"
          onClick={resend}
          disabled={resent === "busy" || resent === "done"}
          className="mt-6 w-full"
        >
          {resent === "busy" ? "Sending…" : resent === "done" ? "Sent again" : "Resend the email"}
        </Button>
        {resent === "error" && (
          <p role="alert" className="mt-2 u-mono text-2xs text-negative">
            Couldn&apos;t resend just now. Wait a minute and try again.
          </p>
        )}
        <button
          onClick={() => {
            setSentTo(null);
            setResent("idle");
            setMode("signup");
          }}
          className="u-tap mt-4 u-mono text-2xs text-text-2 hover:text-text"
        >
          Wrong email? Start again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex items-center gap-2 lg:hidden">
        <span className="u-led" />
        <span className="u-brand text-lg text-text">StudyLedger</span>
      </div>

      <span className="u-label">{mode === "signin" ? "sign in" : "sign up"}</span>
      <h1 className="mt-2 text-xl font-bold text-text">
        {mode === "signin" ? "Sign in" : "Create your account"}
      </h1>
      <p className="mt-1 text-sm text-text-2">
        {mode === "signin"
          ? "Pick up where you left off."
          : "Start tracking what to fix next."}
      </p>

      {GOOGLE_AUTH_ENABLED && (
        <div className="mt-6">
          <GoogleButton next={next} />
          {/* A rule with a word in it, so the two routes read as alternatives
              rather than as a form with something bolted above it. */}
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="u-mono text-2xs text-text-3">or</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>
      )}

      <form onSubmit={submit} className={GOOGLE_AUTH_ENABLED ? "mt-4 space-y-3" : "mt-6 space-y-3"}>
        <label className="block">
          <span className="u-label">email</span>
          <input
            type="email"
            spellCheck={false}
            autoCapitalize="none"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-border-2 bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
        </label>
        <PasswordInput
          label="password"
          labelAction={
            mode === "signin" ? (
              <a href="/auth/reset" className="u-mono text-2xs text-text-2 hover:text-text">
                forgot?
              </a>
            ) : null
          }
          required
          minLength={mode === "signup" ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {mode === "signup" && (
          <p className="u-mono text-2xs text-text-3">
            {MIN_PASSWORD_LENGTH}+ characters. We also check it against known data breaches; only a short, anonymous fragment of it leaves your browser.
          </p>
        )}
        {err && <p role="alert" className="u-mono text-2xs text-negative">{err}</p>}
        {msg && <p className="u-mono text-2xs text-positive">{msg}</p>}

        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
        {/* Stated where the choice is made, not only in a footer link: creating the
            account is the moment of agreement, so it says so right under the button. */}
        {mode === "signup" && (
          <p className="u-mono text-2xs leading-relaxed text-text-3">
            By creating an account you agree to the{" "}
            <Link href="/terms" className="underline hover:text-text">terms</Link> and the{" "}
            <Link href="/privacy" className="underline hover:text-text">privacy policy</Link>.
          </p>
        )}
      </form>

      <button
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setErr(null);
          setMsg(null);
        }}
        className="u-tap mt-4 u-mono text-2xs text-text-2 hover:text-text"
      >
        {mode === "signin"
          ? "No account? Create one"
          : "Already have an account? Sign in"}
      </button>

    </div>
  );
}

/**
 * Rendered outside the Suspense boundary on purpose. LoginForm reads
 * useSearchParams, which makes it client-only, so anything inside that
 * boundary is missing from the initial HTML. This has to be in the HTML:
 * it is the answer to "who are you and what happens to my data".
 */
function TrustBlock() {
  return (
    <div className="mt-8 border-t border-border pt-5">
      <p className="text-xs leading-relaxed text-text-2">
        Built and run by Aryamman Ojha in New Delhi. Your study data is stored in a
        private database only you can read, and anything you type into an AI tool is
        sent to Anthropic to generate the answer. Nothing is sold, and you can export
        or delete everything from Settings at any time.
      </p>
      <p className="u-mono mt-3 text-2xs text-text-3">
        <Link href="/privacy" className="hover:text-text">
          privacy
        </Link>
        {" · "}
        <Link href="/terms" className="hover:text-text">
          terms
        </Link>
        {" · "}
        <a href="mailto:hello@studyledger.in" className="hover:text-text">
          hello@studyledger.in
        </a>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <SplitLayout form="sm">
      <Suspense fallback={<div className="min-h-[24rem]" />}>
        <LoginForm />
      </Suspense>
      <TrustBlock />
    </SplitLayout>
  );
}
