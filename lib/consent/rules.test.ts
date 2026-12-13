import { describe, it, expect } from "vitest";
import { validateGuardianEmail, currentConsentState, parentActions } from "./rules";
import { isUnder18 } from "@/lib/age";
import { todayPartsIST } from "@/lib/date";

describe("validateGuardianEmail", () => {
  it("accepts a parent's address and lower-cases it", () => {
    expect(validateGuardianEmail("  Parent@Example.COM ", "kid@example.com")).toEqual({ ok: true, value: "parent@example.com" });
  });

  it("refuses the student's own inbox, so they cannot approve themselves", () => {
    const r = validateGuardianEmail("Kid@example.com", "kid@example.com");
    expect(r.ok).toBe(false);
  });

  it("refuses things that are not addresses", () => {
    for (const bad of ["", "parent", "parent@", "@example.com", "a b@example.com"]) {
      expect(validateGuardianEmail(bad, "kid@example.com").ok, bad).toBe(false);
    }
  });
});

describe("isUnder18, the line the database also draws", () => {
  const { year, month, day } = todayPartsIST();
  const pad = (n: number) => String(n).padStart(2, "0");

  it("is 18 on the 18th birthday itself, in IST", () => {
    expect(isUnder18(`${year - 18}-${pad(month)}-${pad(day)}`)).toBe(false);
  });

  it("is under 18 the day before", () => {
    const d = new Date(Date.UTC(year - 18, month - 1, day + 1));
    expect(isUnder18(d.toISOString().slice(0, 10))).toBe(true);
  });

  it("treats a missing date as not known to be a child", () => {
    expect(isUnder18(null)).toBe(false);
  });
});

describe("currentConsentState", () => {
  it("goes by the newest row", () => {
    expect(currentConsentState([{ status: "pending" }, { status: "declined" }])).toBe("pending");
    expect(currentConsentState([{ status: "granted" }])).toBe("granted");
    expect(currentConsentState([])).toBe("none");
  });
});

describe("parentActions", () => {
  it("lets a parent answer a live request, and only withdraw after granting", () => {
    expect(parentActions("pending", false)).toEqual(["grant", "decline"]);
    expect(parentActions("pending", true)).toEqual([]);
    expect(parentActions("granted", true)).toEqual(["withdraw"]);
    expect(parentActions("declined", false)).toEqual([]);
    expect(parentActions("superseded", false)).toEqual([]);
  });
});
