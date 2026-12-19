import { useEffect, useState } from "react";
import type { ClaudeAccount } from "../types/bridge";
import { claudeAccountsList } from "../lib/tauri";
import { EVENTS } from "../types/generated/bridgeNames";
import { useTauriEvent } from "./useTauriEvent";

// Saved Claude logins have their own cached readings, separate from token and swap accounts.
export function useDashboardClaudeAccounts(enabled: boolean) {
  const [managed, setManaged] = useState<ClaudeAccount[]>([]);
  const [revision, setRevision] = useState(0);
  const invalidate = () => setRevision(n => n + 1);
  useTauriEvent(EVENTS.REFRESH_COMPLETE, invalidate, []);
  useTauriEvent(EVENTS.CLAUDE_ACCOUNTS_UPDATED, invalidate, []);
  useTauriEvent(EVENTS.SETTINGS_CHANGED, invalidate, []);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void claudeAccountsList().then(list => {
      if (alive) setManaged(list);
    }).catch(() => {});
    return () => { alive = false; };
  }, [enabled, revision]);
  return enabled ? managed : [];
}
