import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { RunNode } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import { useRunSocket } from "../../hooks/useRunSocket";
import { useActivity } from "../../hooks/useActivity";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { RunMeta } from "./RunMeta";
import { NodeStateList } from "./NodeStateList";
import { WorkspaceViewer } from "../workspace/WorkspaceViewer";
import { ChatTab } from "../chat/ChatTab";
import { ActivityMonitor } from "../chat/ActivityMonitor";
import { NodeActions } from "../execution/NodeActions";
import { formatCost } from "../../utils/format";
import styles from "./RunDetailPanel.module.css";

export interface RunDetailPanelProps {
  runId: string;
}

/**
 * Composite detail panel for any run (workflow or chain).
 *
 * Shows run metadata, node list (clickable) on the left, and a chat + workspace
 * preview split on the right — the same live streaming experience that the
 * canvas ExecutionPanel provides, now available for runs launched from
 * ChainsPage or browsed from the run history.
 */
export function RunDetailPanel({ runId }: RunDetailPanelProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const selectedRun = useRunStore((s) => s.selectedRun);
  const selectedRunLoading = useRunStore((s) => s.selectedRunLoading);
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);
  const selectNode = useUIStore((s) => s.selectNode);

  const [confirmAction, setConfirmAction] = useState<null | "delete" | "cancel" | "resume">(null);
  const [resumeNodeIndex, setResumeNodeIndex] = useState<number | null>(null);
  const [rightTab, setRightTab] = useState<"chat" | "workspace">("chat");
  const [nodesPaneCollapsed, setNodesPaneCollapsed] = useState(false);

  useEffect(() => {
    void useRunStore.getState().selectRun(runId);
    return () => {
      void useRunStore.getState().selectRun(null);
    };
  }, [runId]);

  // Clear selected node when unmounting or switching runs so the global
  // selectedNodeId doesn't leak into unrelated pages (e.g. Canvas).
  useEffect(() => {
    return () => {
      selectNode(null);
    };
  }, [runId, selectNode]);

  // Auto-follow: pick the most interesting node as we learn about the run.
  // Priority: RUNNING > PAUSED_FOR_REVIEW > CHECKING > last COMPLETE > ERROR > first.
  useEffect(() => {
    if (!selectedRun) return;
    if (selectedNodeId && selectedRun.nodes.some((n) => n.id === selectedNodeId)) return;
    const nodes = selectedRun.nodes as RunNode[];
    const pick =
      nodes.find((n) => n.state === "RUNNING") ||
      nodes.find((n) => n.state === "PAUSED_FOR_REVIEW") ||
      nodes.find((n) => n.state === "CHECKING") ||
      [...nodes].reverse().find((n) => n.state === "COMPLETE") ||
      nodes.find((n) => n.state === "ERROR") ||
      nodes[0];
    if (pick) selectNode(pick.id);
  }, [selectedRun, selectedNodeId, selectNode]);

  // Join the run room (and the node room for the current selection) so that
  // node:state, chat:message, chat:complete, and agent:activity events stream
  // into the store / CustomEvents — the same wiring CanvasPage uses.
  useRunSocket(runId, selectedNodeId);

  // Activity monitor reads from the same CustomEvent stream
  const { activeTools, activeAgents } = useActivity(
    selectedRun?.runId ?? null,
    selectedNodeId,
  );

  const selectedNode = useMemo<RunNode | null>(() => {
    if (!selectedRun || !selectedNodeId) return null;
    return (selectedRun.nodes as RunNode[]).find((n) => n.id === selectedNodeId) ?? null;
  }, [selectedRun, selectedNodeId]);

  const totalCostDisplay = useMemo(() => {
    if (!selectedRun) return "";
    const total = (selectedRun.nodes as RunNode[]).reduce(
      (sum, n) => sum + (n.costUsd || 0),
      0,
    );
    return formatCost(total);
  }, [selectedRun]);

  if (selectedRunLoading) {
    return <div className={styles.loading}>{t("runs.loadingRun")}</div>;
  }

  if (!selectedRun) {
    return <div className={styles.notFound}>{t("runs.runNotFound")}</div>;
  }

  // Cancel is only meaningful while something is actively running.
  // PAUSED runs are managed via per-node actions (Rerun/Skip) or by deleting
  // the run from history — surfacing "Cancel" on a paused run looks like a
  // bug ("why can I cancel a job that's already stopped?").
  const isActive = selectedRun.state === "RUNNING";
  const isTerminal = ["COMPLETE", "ERROR", "CANCELLED"].includes(selectedRun.state);
  const isRunning = selectedRun.state === "RUNNING";
  const isLastNode =
    selectedNode !== null &&
    selectedRun.nodes.findIndex((n) => n.id === selectedNode.id) === selectedRun.nodes.length - 1;

  const handleCancelConfirmed = async (): Promise<void> => {
    setConfirmAction(null);
    try {
      await useRunStore.getState().cancelHistoryRun(selectedRun.runId);
      useUIStore.getState().addToast({ type: "success", message: t("runs.cancelSuccess") });
    } catch {
      useUIStore.getState().addToast({ type: "error", message: t("runs.cancelFailed") });
    }
  };

  const handleDeleteConfirmed = async (): Promise<void> => {
    setConfirmAction(null);
    try {
      await useRunStore.getState().deleteRun(selectedRun.runId);
      useUIStore.getState().addToast({ type: "success", message: t("runs.deleteSuccess") });
    } catch {
      useUIStore.getState().addToast({ type: "error", message: t("runs.deleteFailed") });
    }
  };

  const handleResumeFromNode = (nodeIndex: number): void => {
    setResumeNodeIndex(nodeIndex);
    setConfirmAction("resume");
  };

  const handleResumeConfirmed = async (): Promise<void> => {
    setConfirmAction(null);
    if (resumeNodeIndex === null || !selectedRun) return;
    if (!selectedRun.workflowId) {
      useUIStore.getState().addToast({ type: "error", message: t("runs.resumeFailed") });
      return;
    }
    try {
      await useRunStore.getState().resumeRun(
        selectedRun.workflowId,
        selectedRun.runId,
        resumeNodeIndex,
      );
      useUIStore.getState().addToast({ type: "success", message: t("runs.resumeSuccess") });
      navigate("/");
    } catch {
      useUIStore.getState().addToast({ type: "error", message: t("runs.resumeFailed") });
    }
  };

  const handleConfirm = (): void => {
    if (confirmAction === "cancel") {
      void handleCancelConfirmed();
    } else if (confirmAction === "delete") {
      void handleDeleteConfirmed();
    } else if (confirmAction === "resume") {
      void handleResumeConfirmed();
    }
  };

  const dialogTitle = confirmAction === "cancel"
    ? t("runs.cancelRun")
    : confirmAction === "delete"
      ? t("runs.deleteRun")
      : t("runs.resumeConfirmTitle");

  const dialogMessage = confirmAction === "cancel"
    ? t("runs.cancelConfirm")
    : confirmAction === "delete"
      ? t("runs.deleteConfirm")
      : t("runs.resumeConfirmMessage", {
          reusedCount: resumeNodeIndex ?? 0,
          startNode: (resumeNodeIndex ?? 0) + 1,
          totalNodes: selectedRun?.nodes.length ?? 0,
        });

  const showMonitor = rightTab === "chat" && isRunning;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerMeta}>
          <RunMeta run={selectedRun} />
        </div>
        <div className={styles.headerActions}>
          {totalCostDisplay && (
            <span className={styles.totalCost}>
              {t("execution.totalCost", { cost: totalCostDisplay })}
            </span>
          )}
          {selectedRun.workflowId && (
            <button
              className={styles.viewOnCanvasBtn}
              onClick={() => {
                useRunStore.getState().setActiveRun(selectedRun);
                navigate(`/w/${selectedRun.workflowId}`);
              }}
              type="button"
              data-testid="run-view-on-canvas-btn"
              title={
                isActive
                  ? t("runs.viewOnCanvasLiveHint")
                  : t("runs.viewOnCanvasReplayHint")
              }
            >
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M2 4h4v4H2zM10 4h4v4h-4zM6 6h4M2 12h4v2H2zM10 12h4v2h-4zM4 8v4M12 8v4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t("runs.viewOnCanvas")}
            </button>
          )}
          {isActive && (
            <button
              className={styles.cancelBtn}
              onClick={() => setConfirmAction("cancel")}
              type="button"
              data-testid="run-cancel-btn"
            >
              {t("runs.cancelRun")}
            </button>
          )}
          {isTerminal && (
            <button
              className={styles.deleteBtn}
              onClick={() => setConfirmAction("delete")}
              type="button"
              data-testid="run-delete-btn"
            >
              {t("runs.deleteRun")}
            </button>
          )}
        </div>
      </div>

      <div className={styles.body}>
        {nodesPaneCollapsed ? (
          <button
            type="button"
            className={styles.nodesPaneRail}
            onClick={() => setNodesPaneCollapsed(false)}
            aria-label={t("runs.expandNodesPane")}
            title={t("runs.expandNodesPane")}
            data-testid="run-detail-nodes-expand"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M6 3l5 5-5 5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className={styles.nodesPaneRailLabel}>
              {t("runs.executionFlow")}
            </span>
            <span className={styles.nodesPaneRailCount}>
              {selectedRun.nodes.length}
            </span>
          </button>
        ) : (
          <aside className={styles.nodesPane} aria-label={t("runs.nodesLabel")}>
            <div className={styles.nodesPaneHeader}>
              <span className={styles.nodesPaneTitle}>{t("runs.executionFlow")}</span>
              <div className={styles.nodesPaneHeaderRight}>
                <span className={styles.nodesPaneCount}>
                  {selectedRun.nodes.length}
                </span>
                <button
                  type="button"
                  className={styles.nodesPaneCollapseBtn}
                  onClick={() => setNodesPaneCollapsed(true)}
                  aria-label={t("runs.collapseNodesPane")}
                  title={t("runs.collapseNodesPane")}
                  data-testid="run-detail-nodes-collapse"
                >
                  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
                    <path
                      d="M10 3l-5 5 5 5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </div>
            <NodeStateList
              nodes={selectedRun.nodes}
              onResumeFromNode={
                isTerminal && selectedRun.workflowId ? handleResumeFromNode : undefined
              }
              selectedNodeId={selectedNodeId}
              onSelectNode={selectNode}
            />
          </aside>
        )}

        <section className={styles.rightPane} data-testid="run-detail-right">
          <div className={styles.rightHeader}>
            <div className={styles.tabs}>
              <button
                type="button"
                className={`${styles.tab} ${rightTab === "chat" ? styles.tabActive : ""}`}
                onClick={() => setRightTab("chat")}
                data-testid="run-detail-tab-chat"
              >
                {isRunning && <span className={styles.runningDot} />}
                {t("execution.chat")}
              </button>
              <button
                type="button"
                className={`${styles.tab} ${rightTab === "workspace" ? styles.tabActive : ""}`}
                onClick={() => setRightTab("workspace")}
                data-testid="run-detail-tab-workspace"
              >
                {t("runs.workspace")}
              </button>
            </div>
            {selectedNode && (
              <span className={styles.selectedNodeLabel}>{selectedNode.label}</span>
            )}
          </div>

          {showMonitor && (
            <div className={styles.monitor}>
              <ActivityMonitor
                activeTools={activeTools}
                activeAgents={activeAgents}
                alwaysShow
              />
            </div>
          )}

          <div className={styles.rightContent}>
            {rightTab === "chat" && selectedNode && (
              <ChatTab runId={selectedRun.runId} nodeId={selectedNode.id} />
            )}
            {rightTab === "chat" && !selectedNode && (
              <div className={styles.emptyTab}>{t("runs.selectNodePrompt")}</div>
            )}
            {rightTab === "workspace" && (
              <WorkspaceViewer
                runId={selectedRun.runId}
                nodes={selectedRun.nodes as RunNode[]}
                activeNodeId={selectedNodeId}
              />
            )}
          </div>

          {selectedNode && rightTab === "chat" && (
            <NodeActions
              runId={selectedRun.runId}
              nodeId={selectedNode.id}
              nodeState={selectedNode.state}
              isLastNode={isLastNode}
            />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        title={dialogTitle}
        message={dialogMessage}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        variant={confirmAction === "delete" ? "destructive" : "default"}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
