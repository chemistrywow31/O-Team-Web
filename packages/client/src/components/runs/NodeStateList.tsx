import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { RunNode } from "@o-team/shared";
import { RunStatusIcon } from "./RunStatusIcon";
import { formatDuration } from "../../utils/duration";
import { formatCost, formatDurationMs } from "../../utils/format";
import styles from "./NodeStateList.module.css";

export interface NodeStateListProps {
  nodes: RunNode[];
  onResumeFromNode?: (nodeIndex: number) => void;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
}

/**
 * Per-node execution status as a numbered vertical timeline.
 *
 * Each node renders as a "step" with an explicit ordinal (1, 2, 3, …) so the
 * sequence is unambiguous, plus a connector line between consecutive steps to
 * reinforce the flow direction. Status icon, label, duration, and cost stay in
 * a single row; error rows expand inline.
 */
export function NodeStateList({
  nodes,
  onResumeFromNode,
  selectedNodeId,
  onSelectNode,
}: NodeStateListProps): JSX.Element {
  const { t } = useTranslation();
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const toggleExpanded = useCallback((nodeId: string): void => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  return (
    <ol className={styles.list} aria-label={t("runs.executionFlow")}>
      {nodes.map((node, index) => {
        const isError = node.state === "ERROR";
        const isSkipped = node.state === "SKIPPED";
        const isPending = node.state === "PENDING";
        const isExpanded = expandedNodes.has(node.id);
        const isSelected = selectedNodeId === node.id;
        const clickable = Boolean(onSelectNode);
        const isLast = index === nodes.length - 1;
        const stepLabel = t("runs.stepShort", { n: index + 1 });

        const showDuration = !isPending && !isSkipped;
        const duration = showDuration
          ? (formatDurationMs(node.durationMs) || formatDuration(node.log.startedAt, node.log.finishedAt))
          : "-";
        const cost = formatCost(node.costUsd);

        const stateClass = isError
          ? styles.stepError
          : node.state === "RUNNING"
            ? styles.stepRunning
            : node.state === "COMPLETE"
              ? styles.stepComplete
              : node.state === "PAUSED_FOR_REVIEW"
                ? styles.stepPaused
                : node.state === "CHECKING"
                  ? styles.stepChecking
                  : isSkipped
                    ? styles.stepSkipped
                    : styles.stepPending;

        const itemClass = [
          styles.step,
          stateClass,
          isLast && styles.stepLast,
          isSkipped && styles.stepRowSkipped,
          isSelected && styles.stepSelected,
          clickable && styles.stepClickable,
        ]
          .filter(Boolean)
          .join(" ");

        const handleRowClick = (): void => {
          if (onSelectNode) onSelectNode(node.id);
        };

        const handleRowKeyDown = (e: React.KeyboardEvent<HTMLLIElement>): void => {
          if (!onSelectNode) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectNode(node.id);
          }
        };

        return (
          <li
            key={node.id}
            className={itemClass}
            onClick={clickable ? handleRowClick : undefined}
            onKeyDown={clickable ? handleRowKeyDown : undefined}
            role={clickable ? "button" : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-pressed={clickable ? isSelected : undefined}
            aria-label={`${stepLabel}: ${node.label}`}
            data-testid={`run-node-row-${index}`}
          >
            <div className={styles.rail} aria-hidden="true">
              <span className={styles.indexBadge}>{index + 1}</span>
              {!isLast && <span className={styles.connector} />}
            </div>

            <div className={styles.body}>
              <div className={styles.headerRow}>
                <RunStatusIcon state={node.state} size="sm" />
                <span className={styles.stepKicker}>{stepLabel}</span>
                <span className={styles.label}>{node.label}</span>
              </div>
              <div className={styles.metaRow}>
                <span className={styles.duration}>{duration}</span>
                {cost && <span className={styles.cost}>{cost}</span>}
                {onResumeFromNode && (
                  <button
                    className={styles.resumeBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      onResumeFromNode(index);
                    }}
                    type="button"
                    data-testid={`resume-from-node-${index}`}
                  >
                    {t("runs.resumeFromHere")}
                  </button>
                )}
                {isError && (
                  <button
                    className={styles.errorToggle}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpanded(node.id);
                    }}
                    type="button"
                    aria-label={isExpanded ? "Collapse error" : "Expand error"}
                  >
                    {isExpanded ? "▲" : "▼"}
                  </button>
                )}
              </div>
              {isError && isExpanded && (
                <div className={styles.errorDetail}>
                  {t("runs.exitCode", { code: node.log.exitCode ?? "unknown" })}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
