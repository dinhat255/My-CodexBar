import { describe, expect, it } from "vitest";
import { makeUsageSnapshot } from "../test/fixtures";
import { dashboardRows, upcomingQuota } from "./dashboardRows";

const now = Date.parse("2026-12-19T06:00:00Z");
const updated = new Date(now).toISOString();
const weekly = {
  ...makeUsageSnapshot("codex").primary, isExhausted: false, usedPercent: 42, windowMinutes: 10080,
  resetsAt: new Date(now + 3 * 3600_000).toISOString(),
};

describe("dashboard reset advice", () => {
  it("prioritizes unused weekly quota only when the short window is usable", () => {
    const short = { ...weekly, windowMinutes: 300 };
    expect(upcomingQuota([short, weekly], updated, now)).toMatchObject({ index: 1, left: 58 });
    expect(upcomingQuota([{ ...short, usedPercent: 100 }, weekly], updated, now)).toBeNull();
    expect(upcomingQuota([short], updated, now)).toBeNull();
  });
  it("excludes stale, expired, low and unknown readings", () => {
    expect(upcomingQuota([weekly], new Date(now - 3600_000).toISOString(), now)).toBeNull();
    for (const override of [{ resetsAt: updated }, { resetsAt: null }, { usedPercent: 89 }]) {
      expect(upcomingQuota([{ ...weekly, ...override }], updated, now)).toBeNull();
    }
  });
  it("keeps managed Claude quotas separate and preserves other providers", () => {
    const rows = dashboardRows(
      [makeUsageSnapshot("claude"), makeUsageSnapshot("gemini")],
      { hidePersonalInfo: true, accountWord: "Account", unavailableText: "Unavailable" },
      { accounts: [], snapshots: {}, accountOrdinals: {}, needsAuthentication: {} },
      { accounts: [], usage: {} },
      ["a", "b"].map((id, index) => ({
        id, email: id + "@example.com", organization: null, plan: null, isSaved: true,
        isActive: index === 0, needsAuthentication: false, usageError: null,
        usage: index ? null : { fiveHour: null, sevenDay: { usedPercent: 23, resetsAt: null }, updatedAt: updated },
      })),
      { accounts: [], usage: {} },
    );
    expect(rows.map(row => row.provider.providerId)).toEqual(["claude", "claude", "gemini"]);
    expect(rows[0].provider.accountEmail).toBe("Account 1");
    expect(rows[0].provider.secondary?.usedPercent).toBe(23);
    expect(rows[1].provider.error).toBe("Unavailable");
  });
});
