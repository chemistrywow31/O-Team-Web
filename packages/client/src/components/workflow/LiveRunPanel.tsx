import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { RunNode } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import { useActivity } from "../../hooks/useActivity";
import { useResizeHandle } from "../../hooks/useResizeHandle";
import { formatCost } from "../../utils/format";
import { NodeActions } from "../execution/NodeActions";
import { CancelButton } from "../execution/CancelButton";
import { ActivityMonitor } from "../chat/ActivityMonitor";
import { WorkspaceViewer } from "../workspace/WorkspaceViewer";
import { ChatTab } from "../chat/ChatTab";
import { LiveMembersPanel } from "./LiveMembersPanel";
import "./LiveRunPanel.css";

/**
 * LiveRunPanel — the Live tab content rendered while a run is active.
 *
 * Adapted from the legacy ExecutionPanel but hosted inside the unified
 * right panel (no edge-resize; the parent panel handles width).
 */
export function LiveRunPanel(): JSX.Element | null {
  const { t } = useTranslation();
  const activeRun = useRunStore((s) => s.activeRun);
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);

  const [view, setView] = useState<"chat" | "preview">("chat");
  const [monitorHeight, setMonitorHeight] = useState(160);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  const { activeTools, activeAgents } = useActivity(
    activeRun?.runId ?? null,
    selectedNodeId,
  );

  const { handleRef: monitorResizeRef, isResizing: isMonitorResizing } =
    useResizeHandle({
      direction: "vertical",
      reverse: true,
      min: 60,
      max: 360,
      initial: monitorHeight,
      onResize: (px) => setMonitorHeight(px),
    });

  if (!activeRun) return null;

  const selectedNode =
    selectedNodeId != null
      ? ((activeRun.nodes as RunNode[]).find((n) => n.id === selectedNodeId) ?? null)
      : null;

  const isRunning = activeRun.state === "RUNNING";
  const showMonitor = view === "chat" && isRunning;
  const previewDir = selectedNode?.workingDir || null;

  const totalCost = (activeRun.nodes as RunNode[]).reduce(
    (sum, n) => sum + (n.costUsd || 0),
    0,
  );
  const totalCostDisplay = formatCost(totalCost);

  return (
    <div className="live-run" data-testid="execution-panel">
      <div className="live-run__head">
        <div className="live-run__head-left">
          {isRunning && <span className="live-run__running-dot" aria-hidden="true" />}
          <span className="live-run__node-label">
            {selectedNode?.label || t("workflow.liveSelectNode")}
          </span>
          {totalCostDisplay && (
            <span className="live-run__cost">
              {t("execution.totalCost", { cost: totalCostDisplay })}
            </span>
          )}
        </div>
        <CancelButton runId={activeRun.runId} runState={activeRun.state} />
      </div>

      <div className="live-run__subtabs">
        <button
          className={`live-run__subtab${view === "chat" ? " live-run__subtab--active" : ""}`}
          onClick={() => setView("chat")}
          type="button"
          data-testid="tab-chat"
        >
          {t("execution.chat")}
        </button>
        <button
          className={`live-run__subtab${view === "preview" ? " live-run__subtab--active" : ""}${!previewDir ? " live-run__subtab--disabled" : ""}`}
          onClick={() => {
            setView("preview");
            setPreviewRefreshKey((k) => k + 1);
          }}
          disabled={!previewDir}
          type="button"
          data-testid="tab-preview"
        >
          {t("execution.preview")}
        </button>
      </div>

      {view === "chat" && (
        <LiveMembersPanel nodeId={selectedNodeId} activeAgents={activeAgents} />
      )}

      {showMonitor && (
        <>
          <div className="live-run__monitor" style={{ height: monitorHeight }}>
            <ActivityMonitor
              activeTools={activeTools}
              activeAgents={activeAgents}
              alwaysShow
            />
          </div>
          <div
            ref={monitorResizeRef}
            className={`live-run__split${isMonitorResizing ? " live-run__split--active" : ""}`}
            role="separator"
            aria-orientation="horizontal"
            tabIndex={0}
          />
        </>
      )}

      <div className="live-run__content">
        {view === "chat" && selectedNodeId && (
          <ChatTab runId={activeRun.runId} nodeId={selectedNodeId} />
        )}
        {view === "preview" && previewDir && (
          <WorkspaceViewer
            key={`${previewRefreshKey}-${selectedNodeId}`}
            directoryPath={previewDir}
          />
        )}
        {view === "chat" && !selectedNodeId && (
          <div className="live-run__empty">
            {t("workflow.liveSelectNodeHint")}
          </div>
        )}
      </div>

      {selectedNode && (() => {
        const selectedIndex = activeRun.nodes.findIndex(
          (n: { id: string }) => n.id === selectedNode.id,
        );
        const workflowId = activeRun.workflowId;
        const canResume =
          !!workflowId &&
          selectedIndex > 0 &&
          (selectedNode.state === "ERROR" || selectedNode.state === "COMPLETE");
        const handleResumeFromHere = canResume
          ? async () => {
              try {
                await useRunStore
                  .getState()
                  .resumeRun(workflowId!, activeRun.runId, selectedIndex);
                useUIStore.getState().addToast({
                  type: "success",
                  message: t("runs.resumeSuccess"),
                });
              } catch {
                useUIStore.getState().addToast({
                  type: "error",
                  message: t("runs.resumeFailed"),
                });
              }
            }
          : undefined;
        return (
          <NodeActions
            runId={activeRun.runId}
            nodeId={selectedNode.id}
            nodeState={selectedNode.state}
            isLastNode={selectedIndex === activeRun.nodes.length - 1}
            errorKind={selectedNode.errorKind}
            errorMessage={selectedNode.errorMessage}
            onResumeFromHere={handleResumeFromHere}
          />
        );
      })()}
    </div>
  );
}
