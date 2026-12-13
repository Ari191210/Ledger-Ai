import { describe, it, expect } from "vitest";
import { nextChapterToFix } from "./fix-next";

const syllabus = [
  { subject: "Physics", topic: "Units and Measurements", covered: true, position: 0 },
  { subject: "Physics", topic: "Motion in a Straight Line", covered: false, position: 1 },
  { subject: "Physics", topic: "Motion in a Plane", covered: false, position: 2 },
  { subject: "Chemistry", topic: "Structure of Atom", covered: false, position: 1 },
  { subject: "Chemistry", topic: "Some Basic Concepts of Chemistry", covered: false, position: 0 },
  { subject: "Maths", topic: "Sets", covered: true, position: 0 },
];
const at = "2026-12-13T10:00:00Z";

describe("nextChapterToFix", () => {
  it("points at the first uncovered chapter of the weakest past-paper subject", () => {
    const r = nextChapterToFix(syllabus, [
      { subject: "Physics", total: 20, correct: 16, taken_at: at },
      { subject: "Chemistry", total: 20, correct: 9, taken_at: at },
    ]);
    expect(r).toEqual({ subject: "Chemistry", topic: "Some Basic Concepts of Chemistry", count: 0, kind: "chapter" });
  });

  it("is enough after a single past paper, which is the first-session goal", () => {
    const r = nextChapterToFix(syllabus, [{ subject: "Physics", total: 10, correct: 6, taken_at: at }]);
    expect(r?.subject).toBe("Physics");
    expect(r?.topic).toBe("Motion in a Straight Line");
  });

  it("ignores papers in subjects with nothing left to cover", () => {
    const r = nextChapterToFix(syllabus, [
      { subject: "Maths", total: 10, correct: 1, taken_at: at },
      { subject: "Physics", total: 10, correct: 9, taken_at: at },
    ]);
    expect(r?.subject).toBe("Physics");
  });

  it("falls back to the first subject in the syllabus with no papers at all", () => {
    expect(nextChapterToFix(syllabus, [])?.subject).toBe("Physics");
  });

  it("returns null when everything is covered or there is no syllabus", () => {
    expect(nextChapterToFix(syllabus.map((t) => ({ ...t, covered: true })), [])).toBeNull();
    expect(nextChapterToFix([], [{ subject: "Physics", total: 5, correct: 1, taken_at: at }])).toBeNull();
  });
});
