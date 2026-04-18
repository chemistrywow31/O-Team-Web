import type { Run } from "@o-team/shared";
import { useTranslation } from "react-i18next";
import { RunStatusIcon } from "./RunStatusIcon";
import { formatDuration } from "../../utils/duration";
import { formatCost, formatDurationMs } from "../../utils/format";
import styles from "./RunListItem.module.css";

export interface RunListItemProps {
  run: Run;
  isSelected: boolean;
  onClick: () => void;
}

/** Individual run entry in the run list. */
export function RunListItem({ run, isSelected, onClick }: RunListItemProps): JSX.Element {
  const { t } = useTranslation();
  const completedNodes = run.nodes.filter(
    (n) => n.state === "COMPLETE" || n.state === "ERROR" || n.state === "SKIPPED"
  ).length;
  const totalNodes = run.nodes.length;
  const totalCost = run.nodes.reduce((sum, n) => sum + (n.costUsd || 0), 0);
  const totalDuration = run.nodes.reduce((sum, n) => sum + (n.durationMs || 0), 0);
  const costDisplay = formatCost(totalCost);
  const durationMsDisplay = formatDurationMs(totalDuration);
  const resumedFrom = run.resumedFrom;

  return (
    <button
      className={`${styles.item} ${isSelected ? styles.selected : ""}`}
      onClick={onClick}
      type="button"
    >
      <div className={styles.left}>
        <RunStatusIcon state={run.state} size="sm" />
        <div className={styles.info}>
          <span className={styles.runId}>{run.runId}</span>
          <span className={styles.workflow}>{run.workflowSnapshot.name}</span>
        </div>
      </div>
      <div className={styles.right}>
        <span className={styles.startTime}>
          {run.startedAt ? new Date(run.startedAt).toLocaleTimeString() : "—"}
        </span>
        <span className={styles.nodeProgress}>
          {t("runs.nodeProgress", { completed: completedNodes, total: totalNodes })}
        </span>
        {costDisplay && (
          <span className={styles.cost}>{costDisplay}</span>
        )}
        <span className={styles.duration}>
          {durationMsDisplay || formatDuration(run.startedAt, run.finishedAt)}
        </span>
        {resumedFrom && (
          <span className={styles.resumedFrom} data-testid="resumed-from">
            {t("runs.resumedFrom", {
              sourceRunId: resumedFrom.runId,
              nodeIndex: resumedFrom.startNodeIndex,
            })}
          </span>
        )}
      </div>
    </button>
  );
}
