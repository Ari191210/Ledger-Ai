"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import {
  GRADES,
  BOARDS,
  STREAMS,
  EXAMS,
  streamApplies,
} from "@/lib/onboarding";
import { completeOnboarding } from "@/app/onboard/actions";
import { MIN_AGE, isUnder18 } from "@/lib/age";
import { todayPartsIST } from "@/lib/date";

// no future dates, and nobody younger than we accept. Built from the IST
// calendar day, not a UTC one, so it turns over at the same moment validateDob
// does: on a UTC cutoff the two disagree for the hours either side of midnight
// IST and the field rejects a birthday the server would have accepted.
const MAX_DOB = (() => {
  const { year, month, day } = todayPartsIST();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${year - MIN_AGE}-${pad(month)}-${pad(day)}`;
})();

export function OnboardForm() {
  const [grade, setGrade] = useState("");
  const [board, setBoard] = useState("");
  const [stream, setStream] = useState("");
  const [exam, setExam] = useState("");
  const [dob, setDob] = useState("");
  const [guardian, setGuardian] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const needsStream = grade && streamApplies(grade);
  const minor = isUnder18(dob);
  const ready =
    grade && board && exam && dob && (!needsStream || stream) && (!minor || guardian.trim());
  // Said under the button while it is greyed out. On a phone the empty field
  // is often a screen above, and a disabled button with no reason reads as broken.
  const missing = [
    !grade && "grade",
    !board && "board",
    needsStream && !stream && "stream",
    !exam && "target exam",
    !dob && "date of birth",
    minor && !guardian.trim() && "parent's email",
  ].filter(Boolean) as string[];

  function submit() {
    setErr(null);
    start(async () => {
      const res = await completeOnboarding({
        grade,
        board,
        stream: needsStream ? stream : null,
        target_exam: exam,
        date_of_birth: dob,
        guardian_email: minor ? guardian : undefined,
      });
      if (res?.error) setErr(res.error);
    });
  }

  return (
    <div>
      <div className="mb-6 flex items-center gap-2 lg:hidden">
        <span className="u-led" />
        <span className="u-brand text-lg text-text">StudyLedger</span>
      </div>
      <span className="u-label">setup</span>
      <h1 className="mt-2 text-xl font-bold text-text">Set up your ledger</h1>
      <p className="mt-1 text-sm text-text-2">
        Five questions. This calibrates every tool to your syllabus.
      </p>

      <div className="mt-7 space-y-6">
        <ChipGroup label="grade" options={GRADES} value={grade} onChange={setGrade} />
        <ChipGroup label="board" options={BOARDS} value={board} onChange={setBoard} />
        {needsStream && (
          <ChipGroup
            label="stream"
            options={STREAMS}
            value={stream}
            onChange={setStream}
          />
        )}
        <ChipGroup
          label="target exam"
          options={EXAMS}
          value={exam}
          onChange={setExam}
        />

        <label className="block">
          <span className="u-label">date of birth</span>
          <input
            type="date"
            required
            value={dob}
            max={MAX_DOB}
            onChange={(e) => setDob(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-border-2 bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
          <span className="mt-1.5 block text-xs leading-relaxed text-text-3">
            India&apos;s data protection law treats under-18s differently, so we have to
            know.
          </span>
        </label>

        {minor && (
          <label className="block">
            <span className="u-label">parent or guardian&apos;s email</span>
            <input
              type="email"
              required
              autoComplete="off"
              value={guardian}
              onChange={(e) => setGuardian(e.target.value)}
              placeholder="parent@example.com"
              className="mt-1.5 w-full rounded-md border border-border-2 bg-surface-2 px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
            <span className="mt-1.5 block text-xs leading-relaxed text-text-3">
              You&apos;re under 18, so the law needs a parent to say yes before we store
              your study data. We&apos;ll email them one link. You can start as soon as
              they approve.
            </span>
          </label>
        )}
      </div>

      {err && <p role="alert" className="mt-4 text-xs text-negative">{err}</p>}

      <Button
        onClick={submit}
        size="lg"
        disabled={!ready || pending}
        className="mt-7 w-full"
      >
        {pending ? "Saving…" : "Continue"}
      </Button>
      {!ready && missing.length > 0 && (
        <p className="mt-2 text-center u-mono text-2xs text-text-3" aria-live="polite">
          still to fill: {missing.join(", ")}
        </p>
      )}
    </div>
  );
}
