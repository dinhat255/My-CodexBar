import { useEffect } from "react";
import { cardMetrics, headerAccount } from "../components/MenuCard";
import type { MetricEntry } from "../components/card/CardMetricRow";
import { ResetStamp } from "../components/card/ResetStamp";
import { quotaColumn, weeklyResetSoon } from "../lib/resetSchedule";
import { ProviderIcon } from "../components/providers/ProviderIcon";
import { useDashboardClaudeAccounts } from "../hooks/useDashboardAccounts";
import { useFormattedResetTime } from "../hooks/useFormattedResetTime";
import { useLocale } from "../hooks/useLocale";
import { useNow } from "../hooks/useNow";
import { dashboardRows, remaining, upcomingQuota, type DashboardCodexAccounts } from "../lib/dashboardRows";
import type { ClaudeTokenOverviewAccounts } from "../lib/overviewAccountRows";
import { isProviderPlaceholder } from "../lib/trayProviders";
import { formatRelativeUpdated } from "../lib/relativeTime";
import { localizeWindowLabel } from "../lib/windowLabels";
import type { ClaudeSwapOverviewAccountsBridge, ProviderUsageSnapshot } from "../types/bridge";
import "./account-dashboard.css";

type Band = { name: string; session?: MetricEntry; weekly?: MetricEntry; other?: MetricEntry };

// Keep model families together even when only one of their windows was reported.
function metricBands(metrics: MetricEntry[], provider: ProviderUsageSnapshot): Band[] {
  const bands: Band[] = [];
  for (const metric of metrics) {
    const column = quotaColumn(metric.snap);
    if (column === "other") {
      bands.push({ name: metric.label, other: metric });
      continue;
    }
    const raw = metric.id === "primary" ? provider.primaryLabel
      : metric.id === "secondary" ? provider.secondaryLabel
      : provider.extraRateWindows.find(w => "extra-" + w.id === metric.id)?.title;
    const family = raw?.match(/^(.+?)\s+(?:5h|5-hour|weekly)$/i)?.[1];
    const name = family ?? (metric.lane === "extra" || metric.lane === "tertiary" ? metric.label : "");
    let band = bands.find(b => b.name === name && !b.other && !b[column]);
    if (!band) {
      band = { name };
      bands.push(band);
    }
    band[column] = metric;
  }
  return bands.length ? bands : [{ name: "" }];
}

function QuotaCell({ metric, now, estimated }: {
  metric: MetricEntry;
  now: number;
  estimated?: boolean;
}) {
  const { snap, label, resetFormatMode } = metric;
  const countdown = useFormattedResetTime(snap.resetsAt, null, true, resetFormatMode);
  const left = remaining(snap);
  const expired = Date.parse(snap.resetsAt ?? "") <= now;
  const highlight = resetFormatMode !== "expires" && weeklyResetSoon(snap, now);
  return (
    <span className="account-dashboard__value" aria-label={label}
      data-column={quotaColumn(snap)} data-weekly-soon={highlight || undefined}>
      <ResetStamp at={snap.resetsAt} fallback="—" />
      <b data-low={left <= 10}>{expired ? "—" : (estimated ? "~" : "") + Math.round(left) + "%"}</b>
      {countdown && <small>{countdown}</small>}
    </span>
  );
}

export function AccountDashboard({ providers, codex, swap, tokens, hidePersonalInfo, onSelect, onLayout }: {
  providers: ProviderUsageSnapshot[];
  codex: DashboardCodexAccounts;
  swap: ClaudeSwapOverviewAccountsBridge;
  tokens: ClaudeTokenOverviewAccounts;
  hidePersonalInfo: boolean;
  onSelect: (id: string) => void;
  onLayout: () => void;
}) {
  const { t, language } = useLocale();
  const now = useNow();
  const managed = useDashboardClaudeAccounts(providers.some(p => p.providerId === "claude"));
  const entries = dashboardRows(providers, {
    hidePersonalInfo, accountWord: t("Account"), unavailableText: t("CodexAccountsUsageUnavailable"),
  }, codex, swap, managed, tokens);
  const rows = entries.map(({ provider: p, key, accountId }) => {
    const identity = headerAccount(p, !accountId && hidePersonalInfo);
    const auth = p.errorState === "needsAuthentication" || p.errorState === "expiredSession";
    const issue = auth ? t("ProviderIssueAuthRequired")
      : isProviderPlaceholder(p) ? t("FetchingProviderData")
      : p.error || p.quotaRefreshFailed ? t("ProviderIssueUnknown") : null;
    const metrics = issue || p.balanceText ? [] : cardMetrics(p, t, language)
      .filter(({ snap }) => !snap.isPlaceholder && !snap.isInformational && Number.isFinite(snap.usedPercent))
      .map(metric => {
        const minutes = metric.snap.windowMinutes;
        if (!accountId || !minutes) return metric;
        const raw = minutes === 10080 ? "Weekly" : minutes === 1440 ? "Daily"
          : minutes % 60 === 0 ? Math.round(minutes / 60) + "-hour" : null;
        return raw ? { ...metric, label: localizeWindowLabel(raw, t) } : metric;
      });
    const soon = p.quotaEstimated ? null : upcomingQuota(metrics.map(m => m.snap), p.updatedAt, now);
    return { p, key, identity, issue, metrics, soon, ordinal:
      accountId && p.providerId === "codex" ? codex.accountOrdinals[accountId] : null };
  });
  rows.sort((a, b) => (a.soon?.reset ?? Infinity) - (b.soon?.reset ?? Infinity) ||
    (b.soon?.left ?? 0) - (a.soon?.left ?? 0));
  const layout = rows.map(row => [row.key, row.metrics.length, !!row.soon, row.issue].join("/")).join("|");
  useEffect(() => { onLayout(); }, [layout, onLayout]);
  return (
    <section className="account-dashboard" aria-label={t("ActionUsageDashboard")}>
      <header className="account-dashboard__line">
        <span><strong>{t("BurndownChartTitle")}</strong><small>{t("Account")} · {rows.length}</small></span>
        <span className="account-dashboard__metrics">
          <strong>{t("PanelFiveHours")}</strong>
          <strong>{t("ProviderWeeklyLabel")}</strong>
        </span>
      </header>
      {rows.map(({ p, key, identity, issue, metrics, soon, ordinal }) => (
        <button type="button" key={key} className="account-dashboard__row"
          data-soon={soon ? "true" : undefined} onClick={() => onSelect(p.providerId)}>
          {soon && <strong className="account-dashboard__warning">
            {t("UpcomingResetNotificationTitle").replace("{}", p.displayName).replace("{}", metrics[soon.index].label)}
          </strong>}
          {metricBands(metrics, p).map((band, index) => (
            <span className="account-dashboard__line" key={band.session?.id ?? band.weekly?.id ?? band.other?.id ?? "empty"}>
              {index === 0 ? (
                <span className="account-dashboard__identity">
                  <ProviderIcon providerId={p.providerId} size={22} />
                  <span>
                    <strong>{identity || p.displayName}</strong>
                    <small>{[
                      identity && p.displayName,
                      ordinal && String(ordinal).padStart(2, "0"),
                      !hidePersonalInfo && p.planName,
                      !issue && p.updatedAt && formatRelativeUpdated(Date.parse(p.updatedAt), t, now),
                    ].filter(Boolean).join(" · ")}</small>
                    {band.name && <span className="account-dashboard__family">{band.name}</span>}
                  </span>
                </span>
              ) : <span className="account-dashboard__family">{band.name}</span>}
              {!metrics.length ? (
                <span className="account-dashboard__issue">
                  {issue ?? p.balanceText ?? t("CodexAccountsUsageUnavailable")}
                </span>
              ) : (
                <span className="account-dashboard__metrics">
                  {[band.session, band.weekly, band.other].map(metric => metric && (
                    <QuotaCell key={metric.id} metric={metric} now={now} estimated={p.quotaEstimated} />
                  ))}
                </span>
              )}
            </span>
          ))}
        </button>
      ))}
    </section>
  );
}
