"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playClick } from "@/lib/sound";
import { MAX_FEEDBACK } from "@/lib/feedback/validate";
import { sendFeedbackAction } from "@/app/(app)/feedback/actions";

/**
 * The feedback box in the top bar. One message at a time, saved to the
 * student's own row in public.feedback with the page it was sent from.
 *
 * A popover, not a modal: it should be quick enough to use mid-task without
 * losing your place, so nothing behind it is blocked.
 */
export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const pathname = usePathname();
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    textRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await sendFeedbackAction({ message, page: pathname });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setMessage("");
      setSent(true);
    });
  }

  const remaining = MAX_FEEDBACK - message.trim().length;

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setSent(false);
          setError(null);
          setOpen((v) => !v);
        }}
        onPointerDown={() => playClick("tap")}
        title="Send feedback"
        aria-label="Send feedback"
        aria-expanded={open}
        aria-controls={panelId}
        className="u-tap grid size-8 place-items-center rounded-md text-text-3 hover:bg-surface-2 hover:text-text"
      >
        <MessageSquare size={15} />
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Send feedback"
          className="u-card absolute right-0 top-10 z-40 w-[min(320px,calc(100vw-32px))] p-4"
        >
          <div className="u-label">feedback</div>

          {sent ? (
            <div className="mt-2">
              <p className="text-sm text-text">Sent. Thank you, it gets read.</p>
              <div className="mt-3 flex justify-end">
                <Button variant="secondary" size="sm" onClick={close}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-2">
              <p className="text-xs text-text-2">
                What&apos;s broken, confusing or missing? This goes to the person who builds StudyLedger,
                without your name. Leave out personal details.
              </p>
              <label htmlFor={`${panelId}-msg`} className="sr-only">
                Your feedback
              </label>
              <textarea
                id={`${panelId}-msg`}
                ref={textRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={MAX_FEEDBACK + 50}
                className="mt-3 w-full resize-y rounded-md border border-border-2 bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className={`u-mono text-2xs ${remaining < 0 ? "text-negative" : "text-text-3"}`}>
                  {remaining}
                </span>
                <Button type="submit" size="sm" disabled={pending || !message.trim() || remaining < 0}>
                  {pending ? "Sending" : "Send"}
                </Button>
              </div>
              {error && (
                <p role="alert" className="u-mono mt-2 text-2xs text-negative">
                  {error}
                </p>
              )}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
