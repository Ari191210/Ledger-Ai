import type { PyqAttempt, SyllabusTopic } from "@/lib/study/types";

export type FixNextItem = {
  subject: string;
  topic: string;
  /** Open mistakes on this topic. 0 for a suggested chapter. */
  count: number;
  /** "mistakes": open mistakes grouped by topic, the original Fix Next.
   *  "chapter": no open mistakes yet, so the next uncovered chapter in the
   *  subject the student is weakest at. */
  kind: "mistakes" | "chapter";
};

/**
 * What to work on when there are no open mistakes to point at.
 *
 * Fix Next used to be built from mistakes alone, so a new student who logged
 * one past paper (the most common first action, 5 of the 9 students who did
 * anything on 13 Dec 2026) saw "nothing flagged yet" and no reason to come
 * back. With a syllabus in place there is always an honest answer: the first
 * chapter not yet covered, in the subject whose past papers went worst.
 *
 * Subject choice, in order: lowest past-paper accuracy over the scoring
 * window among subjects that still have an uncovered chapter; then the subject
 * of the newest past paper; then the first subject in the syllabus. Returns
 * null when nothing is left uncovered.
 */
export function nextChapterToFix(
  syllabus: Pick<SyllabusTopic, "subject" | "topic" | "covered" | "position">[],
  attempts: Pick<PyqAttempt, "subject" | "total" | "correct" | "taken_at">[],
): FixNextItem | null {
  const uncovered = new Map<string, { topic: string; position: number }>();
  const subjectOrder: string[] = [];
  for (const t of syllabus) {
    if (!subjectOrder.includes(t.subject)) subjectOrder.push(t.subject);
    if (t.covered) continue;
    const best = uncovered.get(t.subject);
    if (!best || t.position < best.position) uncovered.set(t.subject, { topic: t.topic, position: t.position });
  }
  if (uncovered.size === 0) return null;

  const acc = new Map<string, { correct: number; total: number }>();
  for (const a of attempts) {
    if (!uncovered.has(a.subject) || a.total <= 0) continue;
    const s = acc.get(a.subject) ?? { correct: 0, total: 0 };
    s.correct += a.correct;
    s.total += a.total;
    acc.set(a.subject, s);
  }

  let subject: string | undefined;
  let worst = Infinity;
  for (const [s, { correct, total }] of acc) {
    const r = correct / total;
    if (r < worst) {
      worst = r;
      subject = s;
    }
  }
  if (!subject) {
    const newest = [...attempts]
      .filter((a) => uncovered.has(a.subject))
      .sort((a, b) => b.taken_at.localeCompare(a.taken_at))[0];
    subject = newest?.subject ?? subjectOrder.find((s) => uncovered.has(s));
  }
  if (!subject) return null;

  return { subject, topic: uncovered.get(subject)!.topic, count: 0, kind: "chapter" };
}
