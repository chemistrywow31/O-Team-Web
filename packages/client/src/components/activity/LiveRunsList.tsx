import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Run } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import { formatDuration } from "../../utils/duration";
import "./LiveRunsList.css";

interface LiveRunsListProps {
  onOpen: (runId: string) => void;
}

/**
 * LiveRunsList — active runs (RUNNING / PAUSED_FOR_REVIEW / CHECKING).
 * Replaces the Dashboard active-pipelines section.
 */
export function LiveRunsList({ onOpen }: LiveRunsListProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dashboardRuns = useRunStore((s) => s.dashboardRuns);
  const dashboardLoading = useRunStore((s) => s.dashboardLoading);

  const handleCancel = useCallback(
    async (runId: string): Promise<void> => {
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
    },
    [t],
  );

  const handleDelete = useCallback(
    async (runId: string): Promise<void> => {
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
    },
    [t],
  );

  if (dashboardLoading) {
    return (
      <div className="live-runs" data-testid="live-runs-list">
        {[1, 2].map((i) => (
          <div key={i} className="live-runs__row live-runs__row--skeleton" />
        ))}
      </div>
    );
  }

  if (dashboardRuns.length === 0) {
    return (
      <div className="activity-empty" data-testid="live-runs-empty">
        <div className="activity-empty__icon" aria-hidden="true">◌</div>
        <p className="activity-empty__title">{t("activity.liveEmptyTitle")}</p>
        <p className="activity-empty__sub">{t("activity.liveEmptySub")}</p>
        <button
          className="activity-empty__cta"
          onClick={() => navigate("/w")}
          type="button"
        >
          {t("activity.startFromWorkflow")}
        </button>
      </div>
    );
  }

  return (
    <ul className="live-runs" data-testid="live-runs-list">
      {dashboardRuns.map((run) => (
        <LiveRunRow
          key={run.runId}
          run={run}
          onOpen={onOpen}
          onCancel={(id) => void handleCancel(id)}
          onDelete={(id) => void handleDelete(id)}
        />
      ))}
    </ul>
  );
}

function LiveRunRow({
  run,
  onOpen,
  onCancel,
  onDelete,
}: {
  run: Run;
  onOpen: (id: string) => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
}): JSX.Element {
  const { t } = useTranslation();
  const total = run.nodes.length;
  const done = run.nodes.filter(
    (n) => n.state === "COMPLETE" || n.state === "ERROR" || n.state === "SKIPPED",
  ).length;
  const active = run.nodes.find(
    (n) => n.state === "RUNNING" || n.state === "PAUSED_FOR_REVIEW" || n.state === "CHECKING",
  );
  const stateLower = (run.state || "").toLowerCase();
  const canCancel = run.state === "RUNNING";

  return (
    <li className={`live-runs__row live-runs__row--${stateLower}`} data-testid={`live-run-${run.runId}`}>
      <span className={`live-runs__pulse live-runs__pulse--${stateLower}`} aria-hidden="true" />
      <div className="live-runs__main">
        <div className="live-runs__name">{run.workflowSnapshot.name}</div>
        <div className="live-runs__meta">
          <span>{done}/{total}</span>
          {active && <span className="live-runs__current">· {active.label}</span>}
          <span>· {formatDuration(run.startedAt, run.finishedAt)}</span>
        </div>
      </div>
      <div className="live-runs__actions">
        <button
          className="live-runs__btn"
          onClick={() => onOpen(run.runId)}
          type="button"
        >
          {t("activity.openRun")}
        </button>
        <button
          className="live-runs__btn live-runs__btn--danger"
          onClick={() => onCancel(run.runId)}
          disabled={!canCancel}
          title={!canCancel ? t("activity.cancelDisabledHint") : undefined}
          type="button"
        >
          {t("runs.cancelRun")}
        </button>
        <button
          className="live-runs__btn live-runs__btn--ghost"
          onClick={() => onDelete(run.runId)}
          type="button"
          aria-label={t("runs.deleteRun")}
          title={t("runs.deleteRun")}
        >
          &times;
        </button>
      </div>
    </li>
  );
}
