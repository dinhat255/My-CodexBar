import type {
  ClaudeAccount, ClaudeAccountWindow, ClaudeSwapOverviewAccountsBridge, ProviderUsageSnapshot,
  RateWindowSnapshot,
} from "../types/bridge";
import { buildPrivateClaudeAccountLabel } from "../components/claudeAccountDisplay";
import {
  claudeAccountOverviewSnapshot, claudeSwapAccountRows, claudeTokenAccountRows, codexAccountRows,
  type ClaudeTokenOverviewAccounts, type CodexOverviewAccounts, type OverviewEntry, type OverviewRowOptions,
} from "./overviewAccountRows";

function managedWindow(window: ClaudeAccountWindow | null, windowMinutes: number) {
  return window && { usedPercent: window.usedPercent, windowMinutes, resetsAt: window.resetsAt ?? undefined };
}

export type DashboardCodexAccounts = CodexOverviewAccounts & {
  needsAuthentication: Record<string, boolean>;
};

export function dashboardRows(
  providers: ProviderUsageSnapshot[],
  options: OverviewRowOptions,
  codex: DashboardCodexAccounts,
  swap: ClaudeSwapOverviewAccountsBridge,
  managed: ClaudeAccount[],
  tokens: ClaudeTokenOverviewAccounts,
): OverviewEntry[] {
  return providers.flatMap((p): OverviewEntry[] => {
    if (p.providerId === "codex" && codex.accounts.length) {
      return codexAccountRows(p, codex, options).map(row => {
        if (row.accountId && codex.needsAuthentication[row.accountId]) {
          row.provider.errorState = "needsAuthentication";
        }
        return row;
      });
    }
    // As in Overview, prefer the configured pool over saved token accounts.
    // Managed logins are the fallback when neither pool has multiple entries.
    if (p.providerId === "claude" && swap.accounts.length > 1) {
      return claudeSwapAccountRows(p, swap, options);
    }
    if (p.providerId === "claude" && tokens.accounts.length > 1) {
      return claudeTokenAccountRows(p, tokens, options);
    }
    if (p.providerId === "claude" && (managed.length > 1 || (managed.length === 1 && !managed[0].isActive))) {
      return managed.map((account, i) => {
        const { label } = buildPrivateClaudeAccountLabel(
          account, i + 1, options.hidePersonalInfo, options.accountWord,
        );
        const usage = account.usage;
        const snapshot = claudeAccountOverviewSnapshot(p, usage && {
          primary: managedWindow(usage.fiveHour, 300),
          secondary: managedWindow(usage.sevenDay, 10080),
          updatedAt: usage.updatedAt,
        }, label, options.unavailableText);
        snapshot.planName = account.plan;
        if (account.needsAuthentication) snapshot.errorState = "needsAuthentication";
        if (account.usageError) snapshot.quotaRefreshFailed = true;
        return { key: "claude/managed/" + account.id, provider: snapshot, accountId: account.id };
      });
    }
    return [{ key: p.providerId, provider: p, accountId: null }];
  });
}

export function remaining(snap: RateWindowSnapshot) {
  return snap.isExhausted ? 0 : Math.max(0, Math.min(100, 100 - snap.usedPercent));
}

// Highlight unused daily or longer quotas resetting in the next twelve hours.
// A spent short window, stale reading or expired reset makes advice unreliable.
export function upcomingQuota(windows: RateWindowSnapshot[], updated: string, now: number) {
  const age = now - Date.parse(updated);
  if (!Number.isFinite(age) || age > 30 * 60_000 || age < -60_000) return null;
  let best: { index: number; reset: number; left: number } | null = null;
  for (const [index, w] of windows.entries()) {
    const reset = Date.parse(w.resetsAt ?? "");
    const left = remaining(w);
    if (!Number.isFinite(left) || left <= 0 || reset <= now || w.monthlyLimitBlock) return null;
    if (!Number.isFinite(reset) || reset - now > 12 * 3600_000 ||
        (w.windowMinutes ?? 0) < 1440 || left < 30 || w.resetRegenerates) continue;
    if (!best || reset < best.reset) best = { index, reset, left };
  }
  return best;
}
