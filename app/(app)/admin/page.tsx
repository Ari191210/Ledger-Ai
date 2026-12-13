import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  TARGETS,
  band,
  formatDay,
  funnelSteps,
  weeklyActiveNow,
  type AgeBand,
  type FunnelData,
} from "@/lib/admin/funnel";

export const metadata = { title: "Launch numbers", robots: { index: false, follow: false } };

const BANDS: { key: AgeBand; label: string }[] = [
  { key: "all", label: "all" },
  { key: "under_18", label: "under 18" },
  { key: "18_plus", label: "18+" },
  { key: "unknown", label: "no dob" },
];

const DAYS = 30;

/**
 * The founder's launch page. Not linked from anywhere in the app.
 *
 * Everything on it comes from public.admin_funnel(), which refuses anyone
 * without studyledger_admin in their auth app_metadata. That refusal is turned
 * into a 404 here, so for every other student this address simply does not
 * exist. Counts only: no row on this page can name a student.
 */
export default async function AdminPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_funnel", { p_days: DAYS });
  if (error) {
    if (error.code === "42501") notFound();
    throw new Error(`admin_funnel failed: ${error.message}`);
  }
  const funnel = data as FunnelData;

  const weekly = weeklyActiveNow(funnel.daily);
  const goal = TARGETS[TARGETS.length - 1].weekly;
  const all = band(funnel.summary, "all");
  const steps = BANDS.map((b) => ({ ...b, steps: funnelSteps(band(funnel.summary, b.key)) }));
  const generated = new Date(funnel.generated_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <span className="u-label">admin</span>
        <h1 className="mt-1 text-lg font-bold text-text">Launch numbers</h1>
        <p className="u-mono mt-1 text-2xs text-text-3">
          ist days · read {generated} · counts only, from rows students wrote themselves
        </p>
      </div>

      {/* 01: the number the targets are about */}
      <section className="u-card p-5">
        <div className="flex items-center justify-between">
          <span className="u-label">01 — weekly active</span>
          <span className="u-led" aria-hidden />
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
          <div className="u-mono text-3xl font-bold leading-none text-text tabular-nums">{weekly}</div>
          <div className="u-mono pb-1 text-2xs text-text-3">
            {TARGETS.map((t) => `${t.weekly} by ${formatDay(t.by)}`).join(" · ")}
          </div>
        </div>
        <div
          className="mt-3 h-1 w-full overflow-hidden rounded-full bg-surface-3"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(weekly, goal)}
          aria-label={`${weekly} students active in the last 7 days, target ${goal}`}
        >
          <div className="h-full bg-accent" style={{ width: `${Math.min(100, (weekly / goal) * 100)}%` }} />
        </div>
        <p className="mt-3 text-xs text-text-2">
          Students who did something (logged, reviewed, focused or asked an AI tool) on any of the last 7 days.
          {all && all.waiting_on_parent > 0 && (
            <>
              {" "}
              <span className="u-mono text-text">{all.waiting_on_parent}</span> under-18{" "}
              {all.waiting_on_parent === 1 ? "account is" : "accounts are"} waiting on a parent&apos;s consent.
            </>
          )}
        </p>
      </section>

      {/* 02: the funnel, all time */}
      <section className="u-card p-5">
        <span className="u-label">02 — funnel, all time</span>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="u-mono text-2xs text-text-3">
                <th className="py-1.5 pr-3 font-medium">step</th>
                {steps.map((b) => (
                  <th key={b.key} className="px-3 py-1.5 text-right font-medium">
                    {b.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {steps[0].steps.map((step, i) => (
                <tr key={step.key} className="border-t border-border">
                  <td className="py-2 pr-3 text-text">
                    {step.label}
                    {step.shareOf && (
                      <span className="u-mono ml-2 text-2xs text-text-3">
                        {step.share === null ? "–" : `${step.share}%`} of {step.shareOf}
                      </span>
                    )}
                  </td>
                  {steps.map((b) => (
                    <td key={b.key} className="u-mono px-3 py-2 text-right tabular-nums text-text">
                      {b.steps[i].count}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-text-2">
          A real score means syllabus topics are in and at least one past paper is logged, so the ring shows
          the student&apos;s own number. Under-18 students without a parent&apos;s consent cannot log anything, so
          they stop at setup.
        </p>
      </section>

      {/* 03: day by day */}
      <section className="u-card p-5">
        <span className="u-label">03 — day by day, last {DAYS} days</span>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead>
              <tr className="u-mono text-2xs text-text-3">
                <th className="py-1.5 pr-3 text-left font-medium">day</th>
                <th className="px-2 py-1.5 font-medium">signups</th>
                <th className="px-2 py-1.5 font-medium">setups</th>
                <th className="px-2 py-1.5 font-medium">first log</th>
                <th className="px-2 py-1.5 font-medium">first score</th>
                <th className="px-2 py-1.5 font-medium">came back</th>
                <th className="px-2 py-1.5 font-medium">active</th>
                <th className="px-2 py-1.5 font-medium">7-day</th>
                <th className="py-1.5 pl-2 font-medium">feedback</th>
              </tr>
            </thead>
            <tbody className="u-mono tabular-nums">
              {funnel.daily.map((d) => (
                <tr key={d.day} className="border-t border-border text-text-2">
                  <td className="py-1.5 pr-3 text-left text-text">{formatDay(d.day)}</td>
                  <Cell n={d.signed_up} />
                  <Cell n={d.set_up} />
                  <Cell n={d.first_log} />
                  <Cell n={d.first_real_score} />
                  <Cell n={d.first_came_back} />
                  <Cell n={d.active} />
                  <Cell n={d.weekly_active} />
                  <Cell n={d.feedback} last />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-text-2">
          &quot;First&quot; columns count students reaching that step for the first time that day, so each one adds
          up to the funnel above.
        </p>
      </section>

      {/* 04: what students said */}
      <section className="u-card p-5">
        <span className="u-label">04 — feedback, newest first</span>
        {funnel.feedback.length === 0 ? (
          <p className="mt-3 text-sm text-text-2">Nothing yet. The button is the speech bubble in the top bar.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {funnel.feedback.map((f, i) => (
              <li key={`${f.created_at}-${i}`} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
                <div className="u-mono text-2xs text-text-3">
                  {new Date(f.created_at).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  {f.page ? ` · ${f.page}` : ""}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-text">{f.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Cell({ n, last }: { n: number; last?: boolean }) {
  return <td className={`py-1.5 ${last ? "pl-2" : "px-2"} ${n === 0 ? "text-text-3" : "text-text"}`}>{n}</td>;
}
