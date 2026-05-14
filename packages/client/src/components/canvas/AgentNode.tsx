import { memo, useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Handle, Position, useReactFlow } from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import type { NodeConfig, NodeState } from "@o-team/shared";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import { useTeamStore } from "../../stores/teamStore";
import "./AgentNode.css";

/** Data payload for AgentNode custom React Flow node. */
export interface AgentNodeData {
  teamId: string;
  teamSlug: string;
  label: string;
  config: NodeConfig;
  executionState?: NodeState;
  [key: string]: unknown; // React Flow requires index signature
}

/** Tool icons for common claude CLI tools. */
const TOOL_ICONS: Record<string, string> = {
  Read: "\uD83D\uDCC4",
  Edit: "\u270F\uFE0F",
  Write: "\uD83D\uDCDD",
  Bash: "\u26A1",
  Glob: "\uD83D\uDD0D",
  Grep: "\uD83D\uDD0E",
  Agent: "\uD83E\uDD16",
  WebSearch: "\uD83C\uDF10",
  WebFetch: "\uD83C\uDF10",
};

/**
 * Custom React Flow node representing an AI agent team in the pipeline.
 *
 * Displays teamSlug, label, optional autoProceed badge, delete button,
 * and source/target handles.
 * During execution mode, shows visual state indicators (pulse, border colors)
 * and current tool activity from the monitor.
 */
function AgentNodeComponent({ id, data, selected }: NodeProps) {
  const { t } = useTranslation();
  const nodeData = data as AgentNodeData;
  const activeRun = useRunStore((s) => s.activeRun);
  const isExecutionMode = activeRun !== null;
  const deleteElements = useWorkflowStore((s) => s.deleteElements);
  const openTeamInternals = useUIStore((s) => s.openTeamInternals);
  const { getEdges } = useReactFlow();

  const [approving, setApproving] = useState(false);

  // Get current node activity from uiStore
  const activity = useUIStore((s) => s.nodeActivities[id]);

  // Team claude assets counts (agents / skills / rules)
  const team = useTeamStore((s) => s.teams.find((tm) => tm._id === nodeData.teamId));
  const ensureTeamAssets = useTeamStore((s) => s.ensureTeamAssets);
  const assets = team?.claudeAssets;

  // Trigger lazy backfill when the team has no cached assets yet OR the cache
  // is empty (legacy teams imported before .claude/ existed on disk).
  useEffect(() => {
    if (!team) return;
    const a = team.claudeAssets;
    const empty = !a || (a.agents.length === 0 && a.skills.length === 0 && a.rules.length === 0);
    if (empty) void ensureTeamAssets(team._id);
  }, [team, ensureTeamAssets]);
  const statCounts: { agents: number; skills: number; rules: number } | null = assets
    ? {
        agents: assets.agents.length,
        skills: assets.skills.length,
        rules: assets.rules.length,
      }
    : null;
  const hasStats = statCounts !== null && (statCounts.agents > 0 || statCounts.skills > 0 || statCounts.rules > 0);

  const stateClass = nodeData.executionState
    ? `agent-node--${nodeData.executionState.toLowerCase()}`
    : "";

  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const connectedEdgeIds = getEdges()
        .filter((edge) => edge.source === id || edge.target === id)
        .map((edge) => edge.id);
      deleteElements([id], connectedEdgeIds);
    },
    [id, deleteElements, getEdges]
  );

  const handleApprove = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!activeRun || approving) return;
      setApproving(true);
      try {
        await useRunStore.getState().approveNode(activeRun.runId, id);
      } finally {
        setApproving(false);
      }
    },
    [activeRun, id, approving]
  );

  const handleStatsClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      openTeamInternals(id);
    },
    [id, openTeamInternals]
  );

  const isPaused = nodeData.executionState === "PAUSED_FOR_REVIEW";

  // Determine if this is the last node in the pipeline
  const isLastNode = activeRun
    ? (activeRun.nodes as Array<{ id: string }>).findIndex((n) => n.id === id) === (activeRun.nodes as Array<{ id: string }>).length - 1
    : false;

  return (
    <div
      className={`agent-node ${selected ? "agent-node--selected" : ""} ${stateClass}`}
      aria-label={`Agent node: ${nodeData.label}, status: ${nodeData.executionState?.toLowerCase() ?? "idle"}`}
    >
      <Handle type="target" position={Position.Top} className="agent-node__handle" />
      {!isExecutionMode && (
        <button
          className="agent-node__delete"
          onClick={handleDelete}
          title={t("common.delete")}
          aria-label={t("common.delete")}
        >
          &times;
        </button>
      )}
      <div className="agent-node__slug">{nodeData.teamSlug}</div>
      <div className="agent-node__label">{nodeData.label}</div>
      {hasStats && statCounts && (
        <button
          type="button"
          className="agent-node__stats"
          onClick={handleStatsClick}
          title={t("canvas.teamInternalsHint")}
          aria-label={t("canvas.teamInternalsHint")}
          data-testid="agent-node-stats"
        >
          <span className="agent-node__stat">
            <span className="agent-node__stat-label">{t("canvas.statsAgents")}</span>
            <span className="agent-node__stat-value">{statCounts.agents}</span>
          </span>
          <span className="agent-node__stat-sep" aria-hidden="true">|</span>
          <span className="agent-node__stat">
            <span className="agent-node__stat-label">{t("canvas.statsSkills")}</span>
            <span className="agent-node__stat-value">{statCounts.skills}</span>
          </span>
          <span className="agent-node__stat-sep" aria-hidden="true">|</span>
          <span className="agent-node__stat">
            <span className="agent-node__stat-label">{t("canvas.statsRules")}</span>
            <span className="agent-node__stat-value">{statCounts.rules}</span>
          </span>
        </button>
      )}
      {nodeData.config.autoProceed && (
        <div className="agent-node__auto-badge" title={t("canvas.autoProceed")}>
          {t("canvas.autoBadge")}
        </div>
      )}
      {/* Activity status — shown during execution when a tool is active */}
      {activity && (
        <div className="agent-node__activity">
          <span className="agent-node__activity-icon">
            {TOOL_ICONS[activity.toolName] || "\uD83D\uDD27"}
          </span>
          <span className="agent-node__activity-name">{activity.toolName}</span>
          <span className="agent-node__activity-pulse" />
        </div>
      )}
      {/* State label for non-running states */}
      {isExecutionMode && !activity && nodeData.executionState && nodeData.executionState !== "PENDING" && (
        <div className={`agent-node__state-label ${isPaused ? "agent-node__state-label--review" : ""}`}>
          {nodeData.executionState === "RUNNING" && t("canvas.running")}
          {nodeData.executionState === "PAUSED_FOR_REVIEW" && t("canvas.paused")}
          {nodeData.executionState === "COMPLETE" && t("canvas.complete")}
          {nodeData.executionState === "ERROR" && t("canvas.error")}
          {nodeData.executionState === "CHECKING" && t("canvas.checking")}
        </div>
      )}
      {/* Inline approve button for PAUSED_FOR_REVIEW */}
      {isPaused && (
        <button
          className="agent-node__approve-btn"
          onClick={handleApprove}
          disabled={approving}
          type="button"
        >
          {approving ? "..." : isLastNode ? t("canvas.complete") : t("canvas.approve")}
        </button>
      )}
      {!isExecutionMode && (
        <div className="agent-node__hint">{t("canvas.deleteHint")}</div>
      )}
      <Handle type="source" position={Position.Bottom} className="agent-node__handle" />
    </div>
  );
}

export const AgentNode = memo(AgentNodeComponent);
