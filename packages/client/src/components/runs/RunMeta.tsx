import { useTranslation } from "react-i18next";
import type { Run } from "@o-team/shared";
import { RunStatusIcon } from "./RunStatusIcon";
import { formatDuration } from "../../utils/duration";
import styles from "./RunMeta.module.css";

export interface RunMetaProps {
  run: Run;
}

/** Run metadata display showing runId, workflow name, state badge, duration, and timestamps. */
export function RunMeta({ run }: RunMetaProps): JSX.Element {
  const { t } = useTranslation();

  const formatTimestamp = (value: Date | string | null): string => {
    if (!value) return "-";
    return new Date(value).toLocaleString();
  };

  return (
    <div className={styles.container}>
      <h2 className={styles.runId}>{run.runId}</h2>
      <div className={styles.workflow}>{run.workflowSnapshot.name}</div>
      <div className={styles.badge}>
        <RunStatusIcon state={run.state} size="md" />
        <span className={styles.stateText}>{run.state}</span>
      </div>
      <div className={styles.meta}>
        <span className={styles.label}>{t("runs.duration")}</span>
        <span className={styles.value}>
          {formatDuration(run.startedAt, run.finishedAt)}
        </span>

        <span className={styles.label}>{t("runs.created")}</span>
        <span className={styles.value}>{formatTimestamp(run.createdAt)}</span>

        <span className={styles.label}>{t("runs.started")}</span>
        <span className={styles.value}>{formatTimestamp(run.startedAt)}</span>

        <span className={styles.label}>{t("runs.finished")}</span>
        <span className={styles.value}>{formatTimestamp(run.finishedAt)}</span>
      </div>
      {run.resumedFrom && (
        <div className={styles.meta}>
          <span className={styles.label}>{t("runs.resumedFrom", {
            sourceRunId: run.resumedFrom.runId,
            nodeIndex: run.resumedFrom.startNodeIndex,
          })}</span>
        </div>
      )}
    </div>
  );
}
