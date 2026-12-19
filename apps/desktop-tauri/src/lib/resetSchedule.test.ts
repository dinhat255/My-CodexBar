import { describe, expect, it } from "vitest";
import { quotaColumn, resetStamp, weeklyResetSoon } from "./resetSchedule";

describe("reset times", () => {
  it("shows the local date and a 12-hour clock at midnight and noon", () => {
    expect(resetStamp(new Date(2026, 11, 9, 0, 5).toISOString())).toBe("09/12 · 12:05 AM");
    expect(resetStamp(new Date(2026, 11, 9, 12, 7).toISOString())).toBe("09/12 · 12:07 PM");
    expect(resetStamp(new Date(2026, 11, 9, 19, 35).toISOString())).toBe("09/12 · 07:35 PM");
    expect(resetStamp(null)).toBeNull();
    expect(resetStamp("unknown")).toBeNull();
  });

  it("highlights only actual weekly resets in the next 24 hours", () => {
    const reset = Date.parse("2026-12-21T05:00:00Z");
    const week = { windowMinutes: 10080, resetsAt: new Date(reset).toISOString() };
    expect(weeklyResetSoon(week, reset - 86400000)).toBe(true);
    expect(weeklyResetSoon(week, reset - 86400001)).toBe(false);
    expect(weeklyResetSoon(week, reset)).toBe(false);
    expect(weeklyResetSoon({ ...week, resetsAt: null }, reset - 1000)).toBe(false);
    expect(weeklyResetSoon({ ...week, resetRegenerates: true }, reset - 1000)).toBe(false);
    expect(weeklyResetSoon({ ...week, windowMinutes: 300 }, reset - 1000)).toBe(false);
    expect(quotaColumn(week)).toBe("weekly");
    expect(quotaColumn({ ...week, windowMinutes: 300 })).toBe("session");
    expect(quotaColumn({ ...week, windowMinutes: 1440 })).toBe("other");
  });
});
