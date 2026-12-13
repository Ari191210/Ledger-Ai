import { describe, it, expect } from "vitest";
import { presetFor, topicKey } from "./preset";
import { CBSE_PCM } from "./cbse-pcm";

describe("presetFor", () => {
  it("gives a CBSE Class 11 PCM student their year's 37 chapters", () => {
    const p = presetFor({ grade: "11", board: "cbse", stream: "pcm", target_exam: "boards" });
    expect(p?.label).toBe("CBSE Class 11 PCM");
    expect(p?.topics).toHaveLength(14 + 9 + 14);
    expect(p?.topics[0]).toEqual({ subject: "Physics", topic: "Units and Measurements", position: 0 });
  });

  it("gives Class 12 boards only Class 12, and Class 12 JEE both years", () => {
    expect(presetFor({ grade: "12", board: "cbse", stream: "pcm", target_exam: "boards" })?.classes).toEqual([12]);
    expect(presetFor({ grade: "12", board: "cbse", stream: "pcm", target_exam: "jee" })?.classes).toEqual([11, 12]);
    expect(presetFor({ grade: "dropper", board: "cbse", stream: "pcm", target_exam: "jee" })?.classes).toEqual([11, 12]);
  });

  it("never repeats a subject + topic pair, which the database would reject", () => {
    for (const grade of ["11", "12", "dropper"]) {
      for (const target_exam of ["jee", "boards"]) {
        const p = presetFor({ grade, board: "cbse", stream: "pcm", target_exam })!;
        const keys = p.topics.map(topicKey);
        expect(new Set(keys).size, `${grade}/${target_exam}`).toBe(keys.length);
      }
    }
  });

  it("tags the year only when two years are in one list", () => {
    const both = presetFor({ grade: "dropper", board: "cbse", stream: "pcm", target_exam: "jee" })!;
    expect(both.topics.filter((t) => t.subject === "Maths" && t.topic.startsWith("Probability")).map((t) => t.topic)).toEqual([
      "Probability (XI)",
      "Probability (XII)",
    ]);
    const one = presetFor({ grade: "12", board: "cbse", stream: "pcm", target_exam: "boards" })!;
    expect(one.topics.some((t) => t.topic.includes("(X"))).toBe(false);
  });

  it("numbers positions per subject, in curriculum order", () => {
    const p = presetFor({ grade: "12", board: "cbse", stream: "pcm", target_exam: "jee" })!;
    const chem = p.topics.filter((t) => t.subject === "Chemistry");
    expect(chem.map((t) => t.position)).toEqual(chem.map((_, i) => i));
    expect(chem[0].topic).toBe("Some Basic Concepts of Chemistry (XI)");
    expect(chem.at(-1)?.topic).toBe("Biomolecules (XII)");
  });

  it("offers nothing it does not have a real list for", () => {
    expect(presetFor({ grade: "11", board: "icse", stream: "pcm", target_exam: "jee" })).toBeNull();
    expect(presetFor({ grade: "11", board: "cbse", stream: "pcb", target_exam: "neet" })).toBeNull();
    expect(presetFor({ grade: "11", board: "cbse", stream: "pcmb", target_exam: "jee" })).toBeNull();
    expect(presetFor({ grade: "10", board: "cbse", stream: null, target_exam: "boards" })).toBeNull();
    expect(presetFor(null)).toBeNull();
  });

  it("keeps the chapter counts the 2026-27 curriculum prints", () => {
    // A tripwire for an accidental edit. Change these only against the source.
    expect([CBSE_PCM[11].Physics.length, CBSE_PCM[11].Chemistry.length, CBSE_PCM[11].Maths.length]).toEqual([14, 9, 14]);
    expect([CBSE_PCM[12].Physics.length, CBSE_PCM[12].Chemistry.length, CBSE_PCM[12].Maths.length]).toEqual([14, 10, 13]);
  });
});
