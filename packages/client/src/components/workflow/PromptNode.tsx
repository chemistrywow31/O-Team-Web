import { memo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Handle, Position, useReactFlow } from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import type { NodeConfig, NodeState } from "@o-team/shared";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useRunStore } from "../../stores/runStore";
import "./PromptNode.css";

/** Sentinel values marking a prompt-only node (no team backing). */
export const PROMPT_NODE_TEAM_ID = "__prompt__";
export const PROMPT_NODE_TEAM_SLUG = "__prompt__";

export function isPromptNode(node: { teamSlug?: string; teamId?: string }): boolean {
  return (
    node.teamSlug === PROMPT_NODE_TEAM_SLUG ||
    node.teamId === PROMPT_NODE_TEAM_ID
  );
}

/** Data payload for PromptNode custom React Flow node. */
export interface PromptNodeData {
  teamId: string;
  teamSlug: string;
  label: string;
  config: NodeConfig;
  executionState?: NodeState;
  [key: string]: unknown;
}

/**
 * Prompt Node — a pure prompt step with no team backing.
 *
 * Rendered with cyan accent (vs. acid green for team nodes)
 * so the two types are visually distinct on the canvas.
 */
function PromptNodeComponent({ id, data, selected }: NodeProps) {
  const { t } = useTranslation();
  const nodeData = data as PromptNodeData;
  const activeRun = useRunStore((s) => s.activeRun);
  const isExecutionMode = activeRun !== null;
  const deleteElements = useWorkflowStore((s) => s.deleteElements);
  const { getEdges } = useReactFlow();

  const stateClass = nodeData.executionState
    ? `prompt-node--${nodeData.executionState.toLowerCase()}`
    : "";

  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const connectedEdgeIds = getEdges()
        .filter((edge) => edge.source === id || edge.target === id)
        .map((edge) => edge.id);
      deleteElements([id], connectedEdgeIds);
    },
    [id, deleteElements, getEdges],
  );

  const promptPreview = nodeData.config.prompt
    ? nodeData.config.prompt.slice(0, 80) + (nodeData.config.prompt.length > 80 ? "…" : "")
    : t("workflow.promptNodeEmpty");

  return (
    <div
      className={`prompt-node ${selected ? "prompt-node--selected" : ""} ${stateClass}`}
      aria-label={`Prompt node: ${nodeData.label}, status: ${nodeData.executionState?.toLowerCase() ?? "idle"}`}
    >
      <Handle type="target" position={Position.Top} className="prompt-node__handle" />
      {!isExecutionMode && (
        <button
          className="prompt-node__delete"
          onClick={handleDelete}
          aria-label={t("common.delete")}
          title={t("common.delete")}
        >
          &times;
        </button>
      )}
      <div className="prompt-node__header">
        <span className="prompt-node__kind" aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 4h12M2 8h8M2 12h10" />
          </svg>
          {t("workflow.promptNodeKind")}
        </span>
      </div>
      <div className="prompt-node__label">{nodeData.label || t("workflow.promptNodeDefaultLabel")}</div>
      <div className="prompt-node__preview">{promptPreview}</div>
      {nodeData.config.autoProceed && (
        <div className="prompt-node__auto-badge" title={t("canvas.autoProceed")}>
          {t("canvas.autoBadge")}
        </div>
      )}
      {isExecutionMode && nodeData.executionState && nodeData.executionState !== "PENDING" && (
        <div className={`prompt-node__state-label prompt-node__state-label--${nodeData.executionState.toLowerCase()}`}>
          {nodeData.executionState === "RUNNING" && t("canvas.running")}
          {nodeData.executionState === "PAUSED_FOR_REVIEW" && t("canvas.paused")}
          {nodeData.executionState === "COMPLETE" && t("canvas.complete")}
          {nodeData.executionState === "ERROR" && t("canvas.error")}
          {nodeData.executionState === "CHECKING" && t("canvas.checking")}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} className="prompt-node__handle" />
    </div>
  );
}

export const PromptNode = memo(PromptNodeComponent);
