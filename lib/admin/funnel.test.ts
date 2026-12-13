import { describe, it, expect } from "vitest";
import { band, formatDay, funnelSteps, weeklyActiveNow, type DailyRow, type SummaryRow } from "./funnel";

const all: SummaryRow = {
  age_band: "all",
  signed_up: 29,
  set_up: 24,
  logged_something: 9,
  got_real_score: 1,
  came_back_later: 2,
  active_last_7_days: 2,
  waiting_on_parent: 0,
};

describe("funnelSteps", () => {
  it("gives each step its count and its share of the step it is measured against", () => {
    const steps = funnelSteps(all);
    expect(steps.map((s) => s.count)).toEqual([29, 24, 9, 1, 2]);
    // came back is a share of signups, not of scores: it is not strictly after one
    expect(steps.map((s) => s.share)).toEqual([null, 83, 38, 11, 7]);
    expect(steps[4].shareOf).toBe("signed up");
  });

  it("does not divide by zero", () => {
    const empty = { ...all, signed_up: 0, set_up: 0, logged_something: 0, got_real_score: 0, came_back_later: 0 };
    expect(funnelSteps(empty).map((s) => s.share)).toEqual([null, null, null, null, null]);
  });

  it("reads zeros when there is no row yet", () => {
    expect(funnelSteps(undefined).every((s) => s.count === 0 && s.share === null)).toBe(true);
  });
});

describe("band", () => {
  it("finds the row for an age band", () => {
    expect(band([all], "all")).toBe(all);
    expect(band([all], "under_18")).toBeUndefined();
  });
});

describe("weeklyActiveNow", () => {
  const row = (day: string, weekly_active: number): DailyRow => ({
    day,
    weekly_active,
    signed_up: 0,
    set_up: 0,
    first_log: 0,
    first_real_score: 0,
    first_came_back: 0,
    active: 0,
    feedback: 0,
  });

  it("takes the newest day whatever the order", () => {
    expect(weeklyActiveNow([row("2026-12-12", 3), row("2026-12-13", 5), row("2026-12-11", 1)])).toBe(5);
  });

  it("is zero with no days", () => {
    expect(weeklyActiveNow([])).toBe(0);
  });
});

describe("formatDay", () => {
  it("prints an IST day without going through Date", () => {
    expect(formatDay("2026-12-13")).toBe("13 dec");
    expect(formatDay("2027-01-03")).toBe("3 jan");
  });

  it("leaves anything else alone", () => {
    expect(formatDay("today")).toBe("today");
  });
});
