import { describe, it, expect } from "vitest";
import { cleanPage, validateFeedback, MAX_FEEDBACK } from "./validate";

describe("validateFeedback", () => {
  it("trims and accepts a real message", () => {
    expect(validateFeedback("  the score is confusing  ", "/score")).toEqual({
      ok: true,
      message: "the score is confusing",
      page: "/score",
    });
  });

  it("refuses an empty or whitespace message", () => {
    expect(validateFeedback("   ", "/score")).toEqual({ ok: false, error: "Write a message first." });
    expect(validateFeedback(undefined, null).ok).toBe(false);
  });

  it("refuses a message over the limit, and allows one exactly at it", () => {
    expect(validateFeedback("a".repeat(MAX_FEEDBACK + 1), null).ok).toBe(false);
    expect(validateFeedback("a".repeat(MAX_FEEDBACK), null).ok).toBe(true);
  });
});

describe("cleanPage", () => {
  it("keeps a plain app path", () => {
    expect(cleanPage("/tools/doubt")).toBe("/tools/doubt");
  });

  it("drops the query string and fragment, which can carry a token", () => {
    expect(cleanPage("/consent/abc?token=secret#x")).toBe("/consent/abc");
  });

  it("turns anything that is not an app path into null", () => {
    expect(cleanPage("https://evil.example/x")).toBeNull();
    expect(cleanPage("//evil.example")).toBeNull();
    expect(cleanPage("")).toBeNull();
    expect(cleanPage(null)).toBeNull();
    expect(cleanPage("/" + "a".repeat(200))).toBeNull();
    expect(cleanPage("/a b")).toBeNull();
  });
});
