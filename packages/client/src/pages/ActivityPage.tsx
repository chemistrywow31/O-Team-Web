import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../stores/runStore";
import { useDashboardSocket } from "../hooks/useDashboardSocket";
import { LiveRunsList } from "../components/activity/LiveRunsList";
import { HistoryList } from "../components/activity/HistoryList";
import { SchedulesList } from "../components/activity/SchedulesList";
import { RunDetailDrawer } from "../components/activity/RunDetailDrawer";
import "./ActivityPage.css";

type ActivityTab = "live" | "history" | "schedules";

const VALID_TABS: ActivityTab[] = ["live", "history", "schedules"];

function parseTab(raw: string | null): ActivityTab {
  if (raw && (VALID_TABS as string[]).includes(raw)) return raw as ActivityTab;
  return "live";
}

/**
 * ActivityPage — unified hub for live runs, run history, and schedules.
 *
 * URL-addressable via `?tab=live|history|schedules` and `?run=<runId>`.
 * The run-detail drawer opens when `?run=` is present on any tab.
 */
export function ActivityPage(): JSX.Element {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = parseTab(searchParams.get("tab"));
  const runId = searchParams.get("run");

  const dashboardRuns = useRunStore((s) => s.dashboardRuns);
  const historyTotal = useRunStore((s) => s.historyTotal);
  const fetchDashboardRuns = useRunStore((s) => s.fetchDashboardRuns);
  const fetchHistoryRuns = useRunStore((s) => s.fetchHistoryRuns);

  const activeRunIds = dashboardRuns.map((r) => r.runId);
  useDashboardSocket(activeRunIds);

  useEffect(() => {
    void fetchDashboardRuns().catch(() => {});
    void fetchHistoryRuns({ limit: 20 }).catch(() => {});
  }, [fetchDashboardRuns, fetchHistoryRuns]);

  const setTab = useCallback(
    (nextTab: ActivityTab) => {
      const next = new URLSearchParams(searchParams);
      next.set("tab", nextTab);
      // Clearing run param on tab change keeps URL tidy
      if (nextTab !== tab) next.delete("run");
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams, tab],
  );

  const openRunDrawer = useCallback(
    (id: string) => {
      const next = new URLSearchParams(searchParams);
      next.set("run", id);
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams],
  );

  const closeRunDrawer = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete("run");
    setSearchParams(next, { replace: false });
  }, [searchParams, setSearchParams]);

  const summary = useMemo(() => {
    const liveCount = dashboardRuns.length;
    const totalCount = historyTotal;
    if (liveCount === 0 && totalCount === 0) return t("activity.summaryIdle");
    if (liveCount === 0) {
      return t("activity.summaryNoLive", { total: totalCount });
    }
    return t("activity.summaryLive", { live: liveCount, total: totalCount });
  }, [dashboardRuns.length, historyTotal, t]);

  return (
    <div className="activity-page" data-testid="activity-page">
      <header className="activity-page__head">
        <h1 className="activity-page__title">{t("activity.title")}</h1>
        <span className="activity-page__summary">{summary}</span>
      </header>

      <nav className="activity-page__tabs" aria-label="Activity sections">
        <TabButton
          active={tab === "live"}
          onClick={() => setTab("live")}
          label={t("activity.tabLive")}
          testid="activity-tab-live"
          badge={dashboardRuns.length > 0 ? dashboardRuns.length : undefined}
          accent="magenta"
        />
        <TabButton
          active={tab === "history"}
          onClick={() => setTab("history")}
          label={t("activity.tabHistory")}
          testid="activity-tab-history"
          accent="acid"
        />
        <TabButton
          active={tab === "schedules"}
          onClick={() => setTab("schedules")}
          label={t("activity.tabSchedules")}
          testid="activity-tab-schedules"
          accent="cyan"
        />
      </nav>

      <section className="activity-page__body">
        {tab === "live" && <LiveRunsList onOpen={openRunDrawer} />}
        {tab === "history" && <HistoryList onOpen={openRunDrawer} />}
        {tab === "schedules" && <SchedulesList />}
      </section>

      <RunDetailDrawer runId={runId} onClose={closeRunDrawer} />
    </div>
  );
}

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  label: string;
  testid: string;
  badge?: number;
  accent: "acid" | "cyan" | "magenta";
}

function TabButton({ active, onClick, label, testid, badge, accent }: TabButtonProps): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`activity-tab${active ? ` activity-tab--active activity-tab--${accent}` : ""}`}
      data-testid={testid}
      aria-current={active ? "page" : undefined}
    >
      <span className="activity-tab__label">{label}</span>
      {typeof badge === "number" && badge > 0 && (
        <span className="activity-tab__badge" data-testid={`${testid}-badge`}>{badge}</span>
      )}
    </button>
  );
}
