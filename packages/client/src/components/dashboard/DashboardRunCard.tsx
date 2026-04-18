import { useTranslation } from "react-i18next";
import type { Run } from "@o-team/shared";
import { RunStatusIcon } from "../runs/RunStatusIcon";
import { formatDuration } from "../../utils/duration";
import { useUIStore } from "../../stores/uiStore";
import styles from "./DashboardRunCard.module.css";

export interface DashboardRunCardProps {
  run: Run;
  onNavigate: (workflowId: string) => void;
  onCancel: (runId: string) => void;
  onDelete: (runId: string) => void;
}

const ACTIVE_STATES = new Set(["RUNNING", "PAUSED"]);
const TERMINAL_STATES = new Set(["COMPLETE", "ERROR", "CANCELLED"]);

const STATE_CARD_CLASS: Partial<Record<string, string>> = {
  RUNNING: styles.cardRunning,
  PAUSED: styles.cardPaused,
  COMPLETE: styles.cardComplete,
  ERROR: styles.cardError,
  CANCELLED: styles.cardCancelled,
};

/** Dashboard card displaying a single run with live status and action buttons. */
export function DashboardRunCard({
  run,
  onNavigate,
  onCancel,
  onDelete,
}: DashboardRunCardProps): JSX.Element {
  const { t } = useTranslation();
  const nodeActivities = useUIStore((s) => s.nodeActivities);

  const completedNodes = run.nodes.filter(
    (n) => n.state === "COMPLETE" || n.state === "ERROR" || n.state === "SKIPPED"
  ).length;
  const totalNodes = run.nodes.length;

  // Find the currently executing node
  const activeNode =
    run.nodes.find((n) => n.state === "RUNNING" || n.state === "CHECKING" || n.state === "PAUSED_FOR_REVIEW") ??
    run.nodes[run.currentNodeIndex] ??
    null;

  const activeTool = activeNode ? nodeActivities[activeNode.id]?.toolName : null;

  const stateCardClass = STATE_CARD_CLASS[run.state] ?? "";

  const isActive = ACTIVE_STATES.has(run.state);
  const isTerminal = TERMINAL_STATES.has(run.state);

  return (
    <article className={`${styles.card} ${stateCardClass}`}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <RunStatusIcon state={run.state} size="md" />
          <span className={styles.workflowName}>{run.workflowSnapshot.name}</span>
        </div>
        <span className={styles.runId}>{run.runId}</span>
      </div>

      {activeNode && (
        <div className={styles.nodeInfo}>
          <div className={styles.currentNode}>
            <span>{t("dashboard.currentNode", { label: activeNode.label })}</span>
            {activeTool && (
              <span className={styles.activeTool}>{activeTool}</span>
            )}
          </div>
        </div>
      )}

      <div className={styles.meta}>
        <span className={styles.nodeProgress}>
          {t("dashboard.nodeProgress", { completed: completedNodes, total: totalNodes })}
        </span>
        <span className={styles.metaItem}>
          {formatDuration(run.startedAt, run.finishedAt)}
        </span>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.btnPrimary}
          onClick={() => onNavigate(run.workflowId)}
        >
          {t("dashboard.goToCanvas")}
        </button>

        {isActive && (
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => onCancel(run.runId)}
            aria-label={t("common.cancel")}
          >
            {t("common.cancel")}
          </button>
        )}

        {isTerminal && (
          <button
            type="button"
            className={styles.btnDanger}
            onClick={() => onDelete(run.runId)}
            aria-label={t("common.delete")}
          >
            {t("common.delete")}
          </button>
        )}
      </div>
    </article>
  );
}
