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

  function save() {
    setErr(null);
    start(async () => {
      const res = await savePresetSyllabus([...done]);
      if (res?.error) setErr(res.error);
    });
  }

  const pct = topics.length ? Math.round((done.size / topics.length) * 100) : 0;

  return (
    <div>
      <span className="u-label">setup · syllabus</span>
      <h1 className="mt-2 text-xl font-bold text-text">Tick what you&apos;ve already finished</h1>
      <p className="mt-1 text-sm text-text-2">
        {label}, {topics.length} chapters from the CBSE {session} curriculum. Your coverage is
        25% of your score, so this gives you a real number from today. You can change it any time.
      </p>

      <div className="mt-6 space-y-6">
        {bySubject.map(([subject, list]) => (
          <fieldset key={subject}>
            <legend className="u-label">
              {subject} · {list.filter((t) => done.has(topicKey(t))).length}/{list.length}
            </legend>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {list.map((t) => {
                const k = topicKey(t);
                return (
                  <label
                    key={k}
                    className="flex cursor-pointer items-start gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-text hover:border-border-2"
                  >
                    <input
                      type="checkbox"
                      checked={done.has(k)}
                      onChange={() => toggle(k)}
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <span>{t.topic}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      {err && <p role="alert" className="mt-4 text-xs text-negative">{err}</p>}

      <Button onClick={save} size="lg" disabled={pending} className="mt-7 w-full">
        {pending ? "Saving…" : `Save · ${pct}% covered`}
      </Button>
      <p className="mt-3 text-center text-xs text-text-3">
        Not CBSE PCM, or want your own list? <Link href="/dashboard" className="underline">Skip</Link>
      </p>
    </div>
  );
}
