import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ReactFlowProvider } from "@xyflow/react";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { FloatingFilePreview } from "../components/workspace/FloatingFilePreview";
import { NodeLibraryPanel } from "../components/workflow/NodeLibraryPanel";
import { WorkflowCanvasV2 } from "../components/workflow/WorkflowCanvasV2";
import { WorkflowRightPanel } from "../components/workflow/WorkflowRightPanel";
import { WorkflowToolbar } from "../components/workflow/WorkflowToolbar";
import { TeamInternalsPanel } from "../components/canvas/TeamInternalsPanel";
import { useWorkflowStore } from "../stores/workflowStore";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";
import { useRunSocket } from "../hooks/useRunSocket";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import "./WorkflowPage.css";

/**
 * WorkflowPage — the unified workflow builder + runner workspace.
 *
 * Layout:
 *   ┌────────────────────────────────────────────────────────────────┐
 *   │  WorkflowToolbar (inline name · New · Open · ⋯ · Save & Run)   │
 *   ├──────────┬─────────────────────────────────────┬───────────────┤
 *   │ Library  │                                     │ Right Panel   │
 *   │  (rail)  │         xyflow canvas               │ Config│Run│Live│
 *   │          │                                     │  (permanent)  │
 *   └──────────┴─────────────────────────────────────┴───────────────┘
 */
export function WorkflowPage(): JSX.Element {
  const { t } = useTranslation();
  const { workflowId } = useParams<{ workflowId?: string }>();
  const navigate = useNavigate();

  const loadWorkflow = useWorkflowStore((s) => s.loadWorkflow);
  const resetWorkflow = useWorkflowStore((s) => s.resetWorkflow);
  const isDirty = useWorkflowStore((s) => s.isDirty);
  const currentWorkflow = useWorkflowStore((s) => s.currentWorkflow);
  const updateWorkflow = useWorkflowStore((s) => s.updateWorkflow);
  const activeRun = useRunStore((s) => s.activeRun);
  const startRun = useRunStore((s) => s.startRun);
  const cancelRun = useRunStore((s) => s.cancelRun);
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);
  const selectNode = useUIStore((s) => s.selectNode);

  const [requestRunTab, setRequestRunTab] = useState(false);

  useRunSocket(activeRun?.runId ?? null, selectedNodeId);

  const isRunActive = !!activeRun && !["COMPLETE", "ERROR", "CANCELLED"].includes(activeRun.state);
  const canRun = !!currentWorkflow && !isDirty;

  useKeyboardShortcuts([
    {
      key: "s",
      meta: true,
      description: "shortcuts.save",
      action: () => {
        if (currentWorkflow && isDirty) void updateWorkflow();
      },
      enabled: !!currentWorkflow && isDirty,
    },
    {
      key: "Enter",
      meta: true,
      description: "shortcuts.run",
      action: () => {
        if (currentWorkflow && canRun) void startRun(currentWorkflow._id, "step-by-step");
      },
      enabled: canRun,
    },
    {
      key: ".",
      meta: true,
      description: "shortcuts.cancel",
      action: () => {
        if (activeRun && isRunActive) void cancelRun(activeRun.runId);
      },
      enabled: isRunActive,
    },
  ]);

  // Load workflow by URL param
  useEffect(() => {
    if (workflowId) {
      void loadWorkflow(workflowId);
    } else {
      resetWorkflow();
    }
    return () => {
      if (!useRunStore.getState().activeRun) {
        resetWorkflow();
      }
    };
  }, [workflowId, loadWorkflow, resetWorkflow]);

  // Auto-follow running node
  useEffect(() => {
    if (!activeRun) return;
    const activeNode =
      activeRun.nodes.find((n) => n.state === "RUNNING") ||
      activeRun.nodes.find((n) => n.state === "PAUSED_FOR_REVIEW") ||
      activeRun.nodes.find((n) => n.state === "CHECKING");
    if (activeNode) {
      selectNode(activeNode.id);
    }
  }, [activeRun, selectNode]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent): void => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const handleNewWorkflowSaved = useCallback(
    (newWorkflowId: string) => {
      navigate(`/w/${newWorkflowId}`, { replace: true });
    },
    [navigate],
  );

  const handleNewWorkflow = useCallback(() => {
    navigate("/w", { replace: true });
  }, [navigate]);

  const handleBrowserNavigate = useCallback(
    (browsedWorkflowId: string) => {
      navigate(browsedWorkflowId ? `/w/${browsedWorkflowId}` : "/w", { replace: true });
    },
    [navigate],
  );

  const handleRunRequested = useCallback(() => {
    setRequestRunTab(true);
  }, []);

  const isExecutionMode = activeRun !== null;

  return (
    <div className="workflow-page" data-testid="workflow-page">
      <WorkflowToolbar
        onNewWorkflowSaved={handleNewWorkflowSaved}
        onNewWorkflow={handleNewWorkflow}
        onBrowserNavigate={handleBrowserNavigate}
        onRunRequested={handleRunRequested}
      />

      <div className="workflow-page__body">
        <NodeLibraryPanel />
        <div className="workflow-page__canvas">
          <ReactFlowProvider>
            <WorkflowCanvasV2 />
          </ReactFlowProvider>
        </div>
        <ErrorBoundary>
          <WorkflowRightPanel
            requestRunTab={requestRunTab}
            onRunTabSeen={() => setRequestRunTab(false)}
          />
        </ErrorBoundary>
      </div>

      {/* Floating file preview — rendered via portal at body level */}
      {!isExecutionMode && <FloatingFilePreview />}

      {/* Floating team internals panel — opened via stats strip on team nodes */}
      <TeamInternalsPanel />
    </div>
  );
}
