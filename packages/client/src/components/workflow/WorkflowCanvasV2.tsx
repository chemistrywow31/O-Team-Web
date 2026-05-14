import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  useReactFlow,
  applyNodeChanges,
  applyEdgeChanges,
} from "@xyflow/react";
import type { OnNodesChange, OnEdgesChange, Connection } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AgentNode } from "../canvas/AgentNode";
import type { AgentNodeData } from "../canvas/AgentNode";
import { AgentEdge } from "../canvas/AgentEdge";
import { PromptNode, isPromptNode } from "./PromptNode";
import { PROMPT_DRAG_MIME, TEAM_DRAG_MIME } from "./NodeLibraryPanel";
import { toast } from "../../lib/toast";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import type { WorkflowNode, WorkflowEdge } from "@o-team/shared";
import "../canvas/WorkflowCanvas.css";

/** Custom node type registry supporting both Team and Prompt nodes. */
const nodeTypes = { agentNode: AgentNode, promptNode: PromptNode };
const edgeTypes = { agentEdge: AgentEdge };

const defaultEdgeOptions = {
  type: "agentEdge" as const,
};

/**
 * WorkflowCanvasV2 — canvas supporting mixed Team + Prompt nodes.
 *
 * Derives React Flow node type from the underlying WorkflowNode:
 *   - teamSlug === "__prompt__" → promptNode
 *   - otherwise → agentNode
 *
 * Accepts two drag MIME types for drop:
 *   - application/oteam-team: creates a TeamNode (addNode)
 *   - application/oteam-prompt: creates a PromptNode (addPromptNode)
 */
export function WorkflowCanvasV2(): JSX.Element {
  const { t } = useTranslation();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const measuredDims = useRef<Map<string, { width: number; height: number }>>(new Map());
  const selectedNodeIds = useRef<Set<string>>(new Set());
  const selectedEdgeIds = useRef<Set<string>>(new Set());

  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const updateNodes = useWorkflowStore((s) => s.updateNodes);
  const updateEdges = useWorkflowStore((s) => s.updateEdges);
  const addNode = useWorkflowStore((s) => s.addNode);
  const addPromptNode = useWorkflowStore((s) => s.addPromptNode);
  const deleteElementsFn = useWorkflowStore((s) => s.deleteElements);
  const undoDeleteFn = useWorkflowStore((s) => s.undoDelete);
  const selectNode = useUIStore((s) => s.selectNode);
  const activeRun = useRunStore((s) => s.activeRun);

  const isExecutionMode = activeRun !== null;

  /** Convert WorkflowNode[] to React Flow Node[], auto-picking node type. */
  const rfNodes = nodes.map((n) => {
    const runNode = isExecutionMode
      ? activeRun.nodes.find((rn) => rn.id === n.id)
      : undefined;
    const dims = measuredDims.current.get(n.id);
    const kind = isPromptNode(n) ? "promptNode" : "agentNode";
    return {
      id: n.id,
      type: kind as "agentNode" | "promptNode",
      position: n.position,
      selected: selectedNodeIds.current.has(n.id),
      ...(dims ? { measured: dims, width: dims.width, height: dims.height } : {}),
      data: {
        teamId: n.teamId,
        teamSlug: n.teamSlug,
        label: n.label,
        config: n.config,
        ...(runNode ? { executionState: runNode.state } : {}),
      } as AgentNodeData,
    };
  });

  useEffect(() => {
    if (!activeRun) return;
    const runningNode = activeRun.nodes.find((rn) => rn.state === "RUNNING");
    if (runningNode) {
      selectNode(runningNode.id);
    }
  }, [activeRun, selectNode]);

  const rfEdges = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    selected: selectedEdgeIds.current.has(e.id),
  }));

  const onNodesChange: OnNodesChange = useCallback(
    (changes) => {
      for (const change of changes) {
        if (change.type === "dimensions" && change.dimensions) {
          measuredDims.current.set(change.id, change.dimensions);
        }
        if (change.type === "select") {
          if (change.selected) {
            selectedNodeIds.current.add(change.id);
          } else {
            selectedNodeIds.current.delete(change.id);
          }
        }
        if (change.type === "remove") {
          measuredDims.current.delete(change.id);
          selectedNodeIds.current.delete(change.id);
        }
      }

      const hasDirtyChange = changes.some(
        (c) => c.type === "position" || c.type === "remove" || c.type === "add" || c.type === "replace",
      );

      const currentNodes = useWorkflowStore.getState().nodes;
      const currentRfNodes = currentNodes.map((n) => {
        const runNode = useRunStore.getState().activeRun?.nodes.find((rn) => rn.id === n.id);
        const dims = measuredDims.current.get(n.id);
        const kind = isPromptNode(n) ? "promptNode" : "agentNode";
        return {
          id: n.id,
          type: kind as "agentNode" | "promptNode",
          position: n.position,
          ...(dims ? { measured: dims, width: dims.width, height: dims.height } : {}),
          data: {
            teamId: n.teamId,
            teamSlug: n.teamSlug,
            label: n.label,
            config: n.config,
            ...(runNode ? { executionState: runNode.state } : {}),
          } as AgentNodeData,
        };
      });
      const updated = applyNodeChanges(changes, currentRfNodes);
      const wfNodes: WorkflowNode[] = updated.map((n) => {
        const d = n.data as AgentNodeData;
        return {
          id: n.id,
          teamId: d.teamId,
          teamSlug: d.teamSlug,
          label: d.label,
          position: n.position,
          config: d.config,
        };
      });

      if (hasDirtyChange) {
        updateNodes(wfNodes);
      } else {
        useWorkflowStore.setState({ nodes: wfNodes });
      }

      for (const change of changes) {
        if (change.type === "select" && change.selected) {
          selectNode(change.id);
        }
      }
    },
    [updateNodes, selectNode],
  );

  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => {
      for (const change of changes) {
        if (change.type === "select") {
          if (change.selected) {
            selectedEdgeIds.current.add(change.id);
          } else {
            selectedEdgeIds.current.delete(change.id);
          }
        }
        if (change.type === "remove") {
          selectedEdgeIds.current.delete(change.id);
        }
      }

      const hasDirtyChange = changes.some(
        (c) => c.type === "remove" || c.type === "add" || c.type === "replace",
      );

      const currentEdges = useWorkflowStore.getState().edges;
      const currentRfEdges = currentEdges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        selected: selectedEdgeIds.current.has(e.id),
      }));
      const updated = applyEdgeChanges(changes, currentRfEdges);
      const wfEdges: WorkflowEdge[] = updated.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      }));

      if (hasDirtyChange) {
        updateEdges(wfEdges);
      } else {
        useWorkflowStore.setState({ edges: wfEdges });
      }
    },
    [updateEdges],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (connection.source === connection.target) return;
      const duplicate = edges.some(
        (e) => e.source === connection.source && e.target === connection.target,
      );
      if (duplicate) return;

      const newEdge: WorkflowEdge = {
        id: `e-${connection.source}-${connection.target}`,
        source: connection.source!,
        target: connection.target!,
      };
      updateEdges([...edges, newEdge]);
    },
    [edges, updateEdges],
  );

  const onDragOver = useCallback(
    (event: React.DragEvent) => {
      if (isExecutionMode) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    },
    [isExecutionMode],
  );

  const { screenToFlowPosition, fitView } = useReactFlow();

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      if (isExecutionMode) return;
      event.preventDefault();

      const teamRaw = event.dataTransfer.getData(TEAM_DRAG_MIME);
      const promptRaw = event.dataTransfer.getData(PROMPT_DRAG_MIME);
      const fallback = event.dataTransfer.getData("text/plain");

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      try {
        if (teamRaw) {
          const { teamId, teamSlug, teamName } = JSON.parse(teamRaw);
          if (!teamId || !teamSlug || !teamName) return;
          addNode(teamId, teamSlug, teamName, position);
          setTimeout(() => fitView({ padding: 0.2, duration: 200 }), 50);
          return;
        }
        if (promptRaw) {
          const { label, prompt } = JSON.parse(promptRaw);
          addPromptNode(label ?? "Prompt Step", prompt ?? "", position);
          setTimeout(() => fitView({ padding: 0.2, duration: 200 }), 50);
          return;
        }
        // Fallback: parse text/plain — attempt team shape first
        if (fallback) {
          const parsed = JSON.parse(fallback);
          if (parsed.teamId && parsed.teamSlug && parsed.teamName) {
            addNode(parsed.teamId, parsed.teamSlug, parsed.teamName, position);
            setTimeout(() => fitView({ padding: 0.2, duration: 200 }), 50);
          }
        }
      } catch {
        // Invalid drag data
      }
    },
    [screenToFlowPosition, addNode, addPromptNode, fitView, isExecutionMode],
  );

  const onDelete = useCallback(
    ({ nodes: deletedNodes, edges: deletedEdges }: { nodes: { id: string }[]; edges: { id: string }[] }) => {
      if (isExecutionMode) return;
      const nodeIds = deletedNodes.map((n) => n.id);
      const edgeIds = deletedEdges.map((e) => e.id);

      if (nodeIds.length > 0 || edgeIds.length > 0) {
        for (const id of nodeIds) {
          measuredDims.current.delete(id);
        }
        deleteElementsFn(nodeIds, edgeIds);
        selectNode(null);
        toast({
          type: "info",
          message: t("canvas.elementDeleted"),
          action: { label: t("common.undo"), onClick: () => undoDeleteFn() },
          autoDismiss: 3000,
        });
      }
    },
    [deleteElementsFn, selectNode, isExecutionMode, undoDeleteFn, t],
  );

  return (
    <div
      className="workflow-canvas"
      ref={reactFlowWrapper}
      onDragOver={onDragOver}
      onDrop={onDrop}
      tabIndex={0}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={isExecutionMode ? undefined : onConnect}
        onDelete={isExecutionMode ? undefined : onDelete}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        nodesDraggable={!isExecutionMode}
        nodesConnectable={!isExecutionMode}
        elementsSelectable={true}
        fitView
        deleteKeyCode={isExecutionMode ? null : ["Backspace", "Delete"]}
      >
        <Background variant={BackgroundVariant.Dots} color="#333" gap={20} />
        <Controls />
      </ReactFlow>
      {nodes.length === 0 && !isExecutionMode && (
        <WorkflowCanvasEmpty />
      )}
    </div>
  );
}

function WorkflowCanvasEmpty(): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="workflow-canvas-empty">
      <div className="workflow-canvas-empty__icon" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="10" y="10" width="18" height="18" rx="2" />
          <rect x="36" y="10" width="18" height="18" rx="2" />
          <rect x="23" y="36" width="18" height="18" rx="2" />
          <path d="M19 28v4a2 2 0 0 0 2 2h22a2 2 0 0 0 2-2v-4" strokeDasharray="2 3" />
        </svg>
      </div>
      <p className="workflow-canvas-empty__title">{t("workflow.emptyTitle")}</p>
      <p className="workflow-canvas-empty__sub">{t("workflow.emptySub")}</p>
    </div>
  );
}
