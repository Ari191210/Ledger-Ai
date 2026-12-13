/**
 * Shapes for the founder's launch page, and the arithmetic on them, with no
 * I/O so it can be tested. The numbers come from public.admin_funnel()
 * (migration 0023), which counts rows students already wrote; nothing here
 * records anything.
 */

export type AgeBand = "all" | "under_18" | "18_plus" | "unknown";

export type SummaryRow = {
  age_band: AgeBand;
  signed_up: number;
  set_up: number;
  logged_something: number;
  got_real_score: number;
  came_back_later: number;
  active_last_7_days: number;
  waiting_on_parent: number;
};

export type DailyRow = {
  day: string; // YYYY-MM-DD, IST
  signed_up: number;
  set_up: number;
  first_log: number;
  first_real_score: number;
  first_came_back: number;
  active: number;
  weekly_active: number;
  feedback: number;
};

export type FeedbackRow = { created_at: string; page: string | null; message: string };

export type FunnelData = {
  generated_at: string;
  summary: SummaryRow[];
  daily: DailyRow[];
  feedback: FeedbackRow[];
};

/** The launch targets the founder set on 13 Dec 2026: weekly active students. */
export const TARGETS = [
  { weekly: 10, by: "2027-01-03" },
  { weekly: 20, by: "2027-01-17" },
] as const;

/**
 * The steps, each with the step its share is taken from. Coming back is not
 * strictly after a score (a student can come back to ask the AI something),
 * so its share is of everyone who signed up rather than of the step above.
 */
export const STEPS = [
  { key: "signed_up", label: "signed up", of: null },
  { key: "set_up", label: "finished setup", of: "signed_up" },
  { key: "logged_something", label: "logged something", of: "set_up" },
  { key: "got_real_score", label: "got a real score", of: "logged_something" },
  { key: "came_back_later", label: "came back on a later day", of: "signed_up" },
] as const satisfies readonly { key: keyof SummaryRow; label: string; of: keyof SummaryRow | null }[];

const LABEL_OF = Object.fromEntries(STEPS.map((s) => [s.key, s.label])) as Record<string, string>;

/** Each step's count, and what share it is of the step it is measured against. */
export function funnelSteps(row: SummaryRow | undefined) {
  return STEPS.map((step) => {
    const count = row ? row[step.key] : 0;
    const base = step.of && row ? row[step.of] : 0;
    return {
      key: step.key,
      label: step.label,
      count,
      share: base ? Math.round((count / base) * 100) : null,
      shareOf: step.of ? LABEL_OF[step.of] : null,
    };
  });
}

export function band(summary: SummaryRow[], age: AgeBand): SummaryRow | undefined {
  return summary.find((r) => r.age_band === age);
}

/** The newest day's rolling 7-day count, which is the number the targets are about. */
export function weeklyActiveNow(daily: DailyRow[]): number {
  if (daily.length === 0) return 0;
  return [...daily].sort((a, b) => (a.day < b.day ? 1 : -1))[0].weekly_active;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "2026-12-13" -> "13 dec". Read from the string, never through Date, so no
 *  time zone can move the day. */
export function formatDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return day;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`;
}
