import { useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";
import { useDashboardSocket } from "../hooks/useDashboardSocket";
import { DashboardRunCard } from "../components/dashboard/DashboardRunCard";
import { RunStatusIcon } from "../components/runs/RunStatusIcon";
import { Skeleton } from "../components/ui/Skeleton";
import { formatDuration } from "../utils/duration";
import "./DashboardPage.css";

/** Pipeline Dashboard page — monitors all active and recently completed runs. */
export function DashboardPage(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const dashboardRuns = useRunStore((s) => s.dashboardRuns);
  const dashboardLoading = useRunStore((s) => s.dashboardLoading);
  const historyRuns = useRunStore((s) => s.historyRuns);
  const historyLoading = useRunStore((s) => s.historyLoading);
  const fetchDashboardRuns = useRunStore((s) => s.fetchDashboardRuns);
  const fetchHistoryRuns = useRunStore((s) => s.fetchHistoryRuns);

  // Subscribe to all active run rooms for live updates
  const activeRunIds = dashboardRuns.map((r) => r.runId);
  useDashboardSocket(activeRunIds);

  useEffect(() => {
    void fetchDashboardRuns().catch(() => {});
    void fetchHistoryRuns({ limit: 10 }).catch(() => {});
  }, [fetchDashboardRuns, fetchHistoryRuns]);

  const handleNavigate = useCallback(
    (workflowId: string): void => {
      navigate(`/canvas/${workflowId}`);
    },
    [navigate]
  );

  const handleCancel = useCallback(async (runId: string): Promise<void> => {
    try {
      await useRunStore.getState().cancelHistoryRun(runId);
      useUIStore.getState().addToast({
        type: "success",
        message: t("runs.cancelSuccess"),
      });
      void useRunStore.getState().fetchDashboardRuns();
    } catch {
      useUIStore.getState().addToast({
        type: "error",
        message: t("runs.cancelFailed"),
      });
    }
  }, [t]);

  const handleDelete = useCallback(async (runId: string): Promise<void> => {
    try {
      await useRunStore.getState().deleteRun(runId);
      useRunStore.getState().removeDashboardRun(runId);
      useUIStore.getState().addToast({
        type: "success",
        message: t("runs.deleteSuccess"),
      });
    } catch {
      useUIStore.getState().addToast({
        type: "error",
        message: t("runs.deleteFailed"),
      });
    }
  }, [t]);

  return (
    <div className="dashboard-page">
      <h1 className="dashboard-page__title">{t("dashboard.title")}</h1>

      {/* Active Pipelines section */}
      <section className="dashboard-page__section">
        <div className="dashboard-page__section-header">
          <h2 className="dashboard-page__section-title">
            {t("dashboard.activePipelines")}
          </h2>
          {dashboardRuns.length > 0 && (
            <span className="dashboard-page__section-count">
              {dashboardRuns.length}
            </span>
          )}
        </div>

        {dashboardLoading ? (
          <div className="dashboard-page__grid">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} variant="card" />
            ))}
          </div>
        ) : dashboardRuns.length === 0 ? (
          <div className="dashboard-page__empty">
            <p>{t("dashboard.noActive")}</p>
            <p className="dashboard-page__empty-hint">{t("dashboard.startNew")}</p>
          </div>
        ) : (
          <div className="dashboard-page__grid">
            {dashboardRuns.map((run) => (
              <DashboardRunCard
                key={run.runId}
                run={run}
                onNavigate={handleNavigate}
                onCancel={(runId) => { void handleCancel(runId); }}
                onDelete={(runId) => { void handleDelete(runId); }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Completed section */}
      <section className="dashboard-page__section">
        <div className="dashboard-page__section-header">
          <h2 className="dashboard-page__section-title">
            {t("dashboard.recentlyCompleted")}
          </h2>
        </div>

        {historyLoading ? (
          <div className="dashboard-page__history-list">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rect" height={36} />
            ))}
          </div>
        ) : historyRuns.length === 0 ? (
          <div className="dashboard-page__empty">
            <p>{t("dashboard.noRecent")}</p>
          </div>
        ) : (
          <div className="dashboard-page__history-list">
            {historyRuns.map((run) => (
              <button
                key={run.runId}
                type="button"
                className="dashboard-page__history-item"
                onClick={() => navigate(`/runs/${run.runId}`)}
              >
                <RunStatusIcon state={run.state} size="sm" />
                <span className="dashboard-page__history-name">
                  {run.workflowSnapshot.name}
                </span>
                <span className="dashboard-page__history-meta">
                  <span>{formatDuration(run.startedAt, run.finishedAt)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
