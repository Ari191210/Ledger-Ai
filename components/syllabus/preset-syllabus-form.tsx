"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { savePresetSyllabus } from "@/app/onboard/syllabus/actions";
import { topicKey, type PresetTopic } from "@/lib/syllabus/preset";

export function PresetSyllabusForm({
  label,
  session,
  topics,
}: {
  label: string;
  session: string;
  topics: PresetTopic[];
}) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const bySubject = useMemo(() => {
    const m = new Map<string, PresetTopic[]>();
    for (const t of topics) m.set(t.subject, [...(m.get(t.subject) ?? []), t]);
    return [...m.entries()];
  }, [topics]);

  function toggle(key: string) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  /** Tick or clear a whole subject: most Class 11 students finish a block of chapters, not one. */
  function toggleSubject(list: PresetTopic[]) {
    setDone((prev) => {
      const next = new Set(prev);
      const all = list.every((t) => next.has(topicKey(t)));
      for (const t of list) {
        if (all) next.delete(topicKey(t));
        else next.add(topicKey(t));
      }
      return next;
    });
  }

  function save() {
    setErr(null);
    start(async () => {
      const res = await savePresetSyllabus([...done]);
      if (res?.error) setErr(res.error);
    });
  }

  const pct = topics.length ? Math.round((done.size / topics.length) * 100) : 0;

  return (
    // Bottom padding on phones so the last chapters are not hidden behind the
    // pinned save bar.
    <div className="pb-24 sm:pb-0">
      <div className="mb-6 flex items-center gap-2 lg:hidden">
        <span className="u-led" />
        <span className="u-brand text-lg text-text">StudyLedger</span>
      </div>
      <span className="u-label">setup · syllabus</span>
      <h1 className="mt-2 text-xl font-bold text-text">Tick what you&apos;ve already finished</h1>
      <p className="mt-1 text-sm text-text-2">
        {label}, {topics.length} chapters from the CBSE {session} curriculum. Your coverage is
        25% of your score, so this gives you a real number from today. You can change it any time.
      </p>

      <div className="mt-6 space-y-6">
        {bySubject.map(([subject, list]) => (
          <fieldset key={subject}>
            <div className="flex items-center justify-between gap-3">
              <legend className="u-label">
                {subject} · {list.filter((t) => done.has(topicKey(t))).length}/{list.length}
              </legend>
              <button
                type="button"
                onClick={() => toggleSubject(list)}
                className="u-tap u-mono text-2xs text-text-2 hover:text-text"
              >
                {list.every((t) => done.has(topicKey(t))) ? "clear all" : "tick all"}
              </button>
            </div>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {list.map((t) => {
                const k = topicKey(t);
                return (
                  <label
                    key={k}
                    className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-text hover:border-border-2 sm:min-h-0"
                  >
                    <input
                      type="checkbox"
                      checked={done.has(k)}
                      onChange={() => toggle(k)}
                      className="size-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span>{t.topic}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      {err && <p role="alert" className="mt-4 hidden text-xs text-negative sm:block">{err}</p>}

      {/* Pinned to the bottom on phones: the list is 37 chapters, about two and
          a half screens, and the only way forward used to be at the very end. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg/95 px-6 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mt-7 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {err && <p role="alert" className="mb-2 text-xs text-negative sm:hidden">{err}</p>}
        <Button onClick={save} size="lg" disabled={pending} className="w-full">
          {pending ? "Saving…" : `Save · ${pct}% covered`}
        </Button>
      </div>
      <p className="mt-3 text-center text-xs text-text-3">
        Not CBSE PCM, or want your own list? <Link href="/dashboard" className="u-tap underline">Skip</Link>
      </p>
    </div>
  );
}
