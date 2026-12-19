import { SESSION_MINUTES, WEEK_MINUTES } from "./metricRowModel";
import type { RateWindowSnapshot } from "../types/bridge";

const localClock = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit", minute: "2-digit", hour12: true,
});

export function resetStamp(at: string | null) {
  if (!at) return null;
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) return null;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return day + "/" + month + " · " + localClock.format(date);
}

type Schedule = Pick<RateWindowSnapshot, "resetsAt" | "windowMinutes" | "resetRegenerates">;

export function quotaColumn(window: Schedule) {
  if (window.windowMinutes === SESSION_MINUTES) return "session";
  if (window.windowMinutes === WEEK_MINUTES) return "weekly";
  return "other";
}

export function weeklyResetSoon(window: Schedule, now: number) {
  if (quotaColumn(window) !== "weekly" || window.resetRegenerates) return false;
  const left = Date.parse(window.resetsAt ?? "") - now;
  return left > 0 && left <= 24 * 60 * 60 * 1000;
}
