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

/** Per-node execution status list with optional row selection and expandable error details. */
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
    <div className={styles.list}>
      {nodes.map((node, index) => {
        const isError = node.state === "ERROR";
        const isSkipped = node.state === "SKIPPED";
        const isPending = node.state === "PENDING";
        const isExpanded = expandedNodes.has(node.id);
        const isSelected = selectedNodeId === node.id;
        const clickable = Boolean(onSelectNode);

        const showDuration = !isPending && !isSkipped;
        const duration = showDuration
          ? (formatDurationMs(node.durationMs) || formatDuration(node.log.startedAt, node.log.finishedAt))
          : "-";
        const cost = formatCost(node.costUsd);

        const rowBaseClass = isSkipped ? styles.nodeRowSkipped : styles.nodeRow;
        const rowClass = [
          rowBaseClass,
          clickable && styles.nodeRowClickable,
          isSelected && styles.nodeRowSelected,
        ]
          .filter(Boolean)
          .join(" ");

        const handleRowClick = (): void => {
          if (onSelectNode) onSelectNode(node.id);
        };

        const handleRowKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
          if (!onSelectNode) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectNode(node.id);
          }
        };

        return (
          <div
            key={node.id}
            className={rowClass}
            onClick={clickable ? handleRowClick : undefined}
            onKeyDown={clickable ? handleRowKeyDown : undefined}
            role={clickable ? "button" : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-pressed={clickable ? isSelected : undefined}
            data-testid={`run-node-row-${index}`}
          >
            <div className={styles.nodeMain}>
              <RunStatusIcon state={node.state} size="sm" />
              <span className={styles.nodeLabel}>{node.label}</span>
              <span className={styles.nodeDuration}>{duration}</span>
              {cost && <span className={styles.nodeCost}>{cost}</span>}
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
                  {isExpanded ? "\u25B2" : "\u25BC"}
                </button>
              )}
            </div>
            {isError && isExpanded && (
              <div className={styles.errorDetail}>
                {t("runs.exitCode", { code: node.log.exitCode ?? "unknown" })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
