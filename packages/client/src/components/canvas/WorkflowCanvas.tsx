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
import { AgentNode } from "./AgentNode";
import type { AgentNodeData } from "./AgentNode";
import { AgentEdge } from "./AgentEdge";
import { CanvasEmptyState } from "./CanvasEmptyState";
import { toast } from "../../lib/toast";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import type { WorkflowNode, WorkflowEdge } from "@o-team/shared";
import "./WorkflowCanvas.css";

const nodeTypes = { agentNode: AgentNode };
const edgeTypes = { agentEdge: AgentEdge };

/** Default edge options using the custom AgentEdge type. */
const defaultEdgeOptions = {
  type: "agentEdge" as const,
};

interface WorkflowCanvasProps {
  onLoadWorkflow?: () => void;
}

/**
 * Main workflow canvas component.
 *
 * Wraps React Flow with custom AgentNode type, handles drag-drop from
 * TeamLibraryPanel, edge creation with self-connect/duplicate prevention,
 * and delete with undo toast support.
 */
export function WorkflowCanvas({ onLoadWorkflow }: WorkflowCanvasProps = {}): JSX.Element {
  const { t } = useTranslation();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  // Track React Flow internal state that gets lost when re-deriving from store
  const measuredDims = useRef<Map<string, { width: number; height: number }>>(new Map());
  const selectedNodeIds = useRef<Set<string>>(new Set());
  const selectedEdgeIds = useRef<Set<string>>(new Set());

  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const updateNodes = useWorkflowStore((s) => s.updateNodes);
  const updateEdges = useWorkflowStore((s) => s.updateEdges);
  const addNode = useWorkflowStore((s) => s.addNode);
  const deleteElementsFn = useWorkflowStore((s) => s.deleteElements);
  const undoDeleteFn = useWorkflowStore((s) => s.undoDelete);
  const selectNode = useUIStore((s) => s.selectNode);
  const activeRun = useRunStore((s) => s.activeRun);

  const isExecutionMode = activeRun !== null;

  /** Convert WorkflowNode[] to React Flow Node[] format, preserving internal RF state. */
  const rfNodes = nodes.map((n) => {
    const runNode = isExecutionMode
      ? activeRun.nodes.find((rn) => rn.id === n.id)
      : undefined;
    const dims = measuredDims.current.get(n.id);
    return {
      id: n.id,
      type: "agentNode" as const,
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

  // Auto-select the currently running node
  useEffect(() => {
    if (!activeRun) return;
    const runningNode = activeRun.nodes.find((rn) => rn.state === "RUNNING");
    if (runningNode) {
      selectNode(runningNode.id);
    }
  }, [activeRun, selectNode]);

  /** Convert WorkflowEdge[] to React Flow Edge[] format. */
  const rfEdges = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    selected: selectedEdgeIds.current.has(e.id),
  }));

  const onNodesChange: OnNodesChange = useCallback(
    (changes) => {
      // Capture dimension and selection changes to preserve across re-renders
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

      // Only user-initiated changes should mark dirty (not dimensions/select from React Flow internals)
      const hasDirtyChange = changes.some(
        (c) => c.type === "position" || c.type === "remove" || c.type === "add" || c.type === "replace",
      );

      // Always read latest nodes from store to avoid stale closure
      const currentNodes = useWorkflowStore.getState().nodes;
      const currentRfNodes = currentNodes.map((n) => {
        const runNode = useRunStore.getState().activeRun?.nodes.find((rn) => rn.id === n.id);
        const dims = measuredDims.current.get(n.id);
        return {
          id: n.id,
          type: "agentNode" as const,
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
        // Update nodes without marking dirty (dimensions/select only)
        useWorkflowStore.setState({ nodes: wfNodes });
      }

      // Track selection
      for (const change of changes) {
        if (change.type === "select" && change.selected) {
          selectNode(change.id);
        }
      }
    },
    [updateNodes, selectNode]
  );

  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => {
      // Track edge selection and removal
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

      // Only user-initiated changes should mark dirty
      const hasDirtyChange = changes.some(
        (c) => c.type === "remove" || c.type === "add" || c.type === "replace",
      );

      // Always read latest edges from store to avoid stale closure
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
    [updateEdges]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      // Prevent self-connection
      if (connection.source === connection.target) return;
      // Prevent duplicate edges
      const duplicate = edges.some(
        (e) => e.source === connection.source && e.target === connection.target
      );
      if (duplicate) return;

      const newEdge: WorkflowEdge = {
        id: `e-${connection.source}-${connection.target}`,
        source: connection.source!,
        target: connection.target!,
      };
      updateEdges([...edges, newEdge]);
    },
    [edges, updateEdges]
  );

  /** Allow drag-over for external team drops (disabled in execution mode). */
  const onDragOver = useCallback(
    (event: React.DragEvent) => {
      if (isExecutionMode) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    },
    [isExecutionMode]
  );

  const { screenToFlowPosition, fitView, getNodes, getEdges } = useReactFlow();

  /** Handle drop of team data from TeamLibraryPanel (disabled in execution mode). */
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      if (isExecutionMode) return;
      event.preventDefault();
      const raw = event.dataTransfer.getData("application/oteam-team")
        || event.dataTransfer.getData("text/plain");
      if (!raw) return;

      try {
        const { teamId, teamSlug, teamName } = JSON.parse(raw);
        if (!teamId || !teamSlug || !teamName) return;
        const position = screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        addNode(teamId, teamSlug, teamName, position);
        // Fit viewport to show all nodes after adding
        setTimeout(() => fitView({ padding: 0.2, duration: 200 }), 50);
      } catch {
        // Invalid drag data, ignore
      }
    },
    [screenToFlowPosition, addNode, fitView, isExecutionMode]
  );

  /** Handle delete via React Flow's built-in delete key handling. */
  const onDelete = useCallback(
    ({ nodes: deletedNodes, edges: deletedEdges }: { nodes: { id: string }[]; edges: { id: string }[] }) => {
      if (isExecutionMode) return;
      const nodeIds = deletedNodes.map((n) => n.id);
      const edgeIds = deletedEdges.map((e) => e.id);

      if (nodeIds.length > 0 || edgeIds.length > 0) {
        // Clean up measured dimensions for deleted nodes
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
    [deleteElementsFn, selectNode, isExecutionMode, undoDeleteFn, t]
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
      {nodes.length === 0 && !isExecutionMode && onLoadWorkflow && (
        <CanvasEmptyState onLoadWorkflow={onLoadWorkflow} />
      )}
    </div>
  );
}
