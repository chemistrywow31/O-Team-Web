import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, useBlocker } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ReactFlowProvider } from "@xyflow/react";
import { TeamLibraryPanel } from "../components/canvas/TeamLibraryPanel";
import { WorkflowCanvas } from "../components/canvas/WorkflowCanvas";
import { NodeConfigPanel } from "../components/canvas/NodeConfigPanel";
import { Toolbar } from "../components/canvas/Toolbar";
import { WorkflowBrowserPanel } from "../components/canvas/WorkflowBrowserPanel";
import { ExecutionPanel } from "../components/execution/ExecutionPanel";
import { TeamInternalsPanel } from "../components/canvas/TeamInternalsPanel";
import { FloatingFilePreview } from "../components/workspace/FloatingFilePreview";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useWorkflowStore } from "../stores/workflowStore";
import { useRunStore } from "../stores/runStore";
import { useUIStore } from "../stores/uiStore";
import { useRunSocket } from "../hooks/useRunSocket";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import "./CanvasPage.css";

/**
 * CanvasPage assembles all canvas builder components into a full page layout.
 *
 * Supports both `/canvas` (new workflow) and `/canvas/:workflowId` (load existing).
 * When an activeRun exists, shows a right-side chat panel alongside the canvas.
 */
export function CanvasPage() {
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
  const chatPopupOpen = useUIStore((s) => s.chatPopupOpen);
  const setChatPopupOpen = useUIStore((s) => s.setChatPopupOpen);
  const selectNode = useUIStore((s) => s.selectNode);

  // Wire Socket.IO events for real-time run updates
  useRunSocket(activeRun?.runId ?? null, selectedNodeId);

  // Determine run state for shortcut guards
  const isRunActive = !!activeRun && !["COMPLETE", "ERROR", "CANCELLED"].includes(activeRun.state);
  const canRun = !!currentWorkflow && !isDirty;

  // Keyboard shortcuts
  useKeyboardShortcuts([
    {
      key: "s",
      meta: true,
      description: "shortcuts.save",
      action: () => {
        // Only save when a workflow already exists (has been named).
        // If not yet named the Toolbar name-dialog flow is needed; skip silently.
        if (currentWorkflow && isDirty) {
          void updateWorkflow();
        }
      },
      enabled: !!currentWorkflow && isDirty,
    },
    {
      key: "Enter",
      meta: true,
      description: "shortcuts.run",
      action: () => {
        if (currentWorkflow && canRun) {
          void startRun(currentWorkflow._id, "step-by-step");
        }
      },
      enabled: canRun,
    },
    {
      key: ".",
      meta: true,
      description: "shortcuts.cancel",
      action: () => {
        if (activeRun && isRunActive) {
          void cancelRun(activeRun.runId);
        }
      },
      enabled: isRunActive,
    },
  ]);

  // Load workflow from URL param on mount / param change
  useEffect(() => {
    if (workflowId) {
      void loadWorkflow(workflowId);
    } else {
      resetWorkflow();
    }
    return () => {
      // Don't reset workflow if a run is active — preserve state for when user returns
      if (!useRunStore.getState().activeRun) {
        resetWorkflow();
      }
    };
  }, [workflowId, loadWorkflow, resetWorkflow]);

  // Auto-follow running node
  useEffect(() => {
    if (!activeRun) return;
    // Auto-select the active node: RUNNING first, then PAUSED_FOR_REVIEW, then CHECKING
    const activeNode = activeRun.nodes.find((n) => n.state === "RUNNING")
      || activeRun.nodes.find((n) => n.state === "PAUSED_FOR_REVIEW")
      || activeRun.nodes.find((n) => n.state === "CHECKING");
    if (activeNode) {
      selectNode(activeNode.id);
    }
  }, [activeRun, selectNode]);

  // Warn on browser tab/window close when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // Block in-app React Router navigation when there are unsaved changes
  const blocker = useBlocker(isDirty);

  const handleNewWorkflowSaved = useCallback(
    (newWorkflowId: string) => {
      navigate(`/canvas/${newWorkflowId}`, { replace: true });
    },
    [navigate]
  );

  const [browserOpen, setBrowserOpen] = useState(false);

  const handleBrowserToggle = useCallback(() => {
    setBrowserOpen((prev) => !prev);
  }, []);

  const handleNewWorkflow = useCallback(() => {
    navigate("/canvas", { replace: true });
  }, [navigate]);

  const handleBrowserNavigate = useCallback(
    (browsedWorkflowId: string) => {
      if (browsedWorkflowId) {
        navigate(`/canvas/${browsedWorkflowId}`, { replace: true });
      } else {
        navigate("/canvas", { replace: true });
      }
    },
    [navigate]
  );

  const isExecutionMode = activeRun !== null;

  return (
    <div className="canvas-page">
      <Toolbar
        onNewWorkflowSaved={handleNewWorkflowSaved}
        onBrowserToggle={handleBrowserToggle}
        browserOpen={browserOpen}
        onNewWorkflow={handleNewWorkflow}
      />
      <WorkflowBrowserPanel
        open={browserOpen}
        onClose={() => setBrowserOpen(false)}
        onNavigate={handleBrowserNavigate}
      />
      <div className="canvas-page__body">
        <TeamLibraryPanel />
        <ReactFlowProvider>
          <WorkflowCanvas onLoadWorkflow={() => setBrowserOpen(true)} />
        </ReactFlowProvider>
        {!isExecutionMode && <NodeConfigPanel />}
        {/* Right-side panel — inside body for side-by-side layout */}
        {isExecutionMode && (
          <ErrorBoundary>
            <ExecutionPanel />
          </ErrorBoundary>
        )}
      </div>
      {/* Floating file preview — rendered via portal at body level */}
      {!isExecutionMode && <FloatingFilePreview />}
      {/* Team internals — floating panel, available in both edit and execution mode */}
      <TeamInternalsPanel />
      {/* Unsaved changes navigation blocker dialog */}
      <ConfirmDialog
        open={blocker.state === "blocked"}
        title={t("canvas.unsavedTitle")}
        message={t("canvas.unsavedMessage")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        variant="destructive"
        onConfirm={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      />
      {/* Toggle button when panel is closed */}
      {isExecutionMode && !chatPopupOpen && (
        <button
          className="chat-toggle-btn"
          onClick={() => setChatPopupOpen(true)}
          type="button"
          aria-label="Open chat"
          data-testid="chat-toggle-btn"
        >
          {"\uD83D\uDCAC"}
          {activeRun.state === "RUNNING" && (
            <span className="chat-toggle-btn__badge" />
          )}
        </button>
      )}
    </div>
  );
}
