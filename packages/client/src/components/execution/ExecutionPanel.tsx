import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { RunNode } from "@o-team/shared";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import { useActivity } from "../../hooks/useActivity";
import { useResizeHandle } from "../../hooks/useResizeHandle";
import { formatCost } from "../../utils/format";
import { NodeActions } from "./NodeActions";
import { CancelButton } from "./CancelButton";
import { ActivityMonitor } from "../chat/ActivityMonitor";
import { WorkspaceViewer } from "../workspace/WorkspaceViewer";
import { ChatTab } from "../chat/ChatTab";
import "./ExecutionPanel.css";

/**
 * ExecutionPanel renders a resizable right-side panel during execution mode.
 *
 * Layout (when chat tab active):
 *   [Header]
 *   [ActivityMonitor — resizable top section]
 *   [--- drag handle ---]
 *   [ChatTab — fills remaining space]
 *   [NodeActions footer]
 *
 * Includes a left-edge resize handle for adjusting panel width.
 */
export function ExecutionPanel(): JSX.Element | null {
  const { t } = useTranslation();
  const activeRun = useRunStore((s) => s.activeRun);
  const activeTab = useUIStore((s) => s.activeTab);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const chatPopupOpen = useUIStore((s) => s.chatPopupOpen);
  const setChatPopupOpen = useUIStore((s) => s.setChatPopupOpen);
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);

  const [panelWidth, setPanelWidth] = useState(420);
  const [monitorHeight, setMonitorHeight] = useState(180);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  // Lightweight activity tracking for the monitor panel (no message state)
  const { activeTools, activeAgents } = useActivity(
    activeRun?.runId ?? null,
    selectedNodeId
  );

  const { handleRef: resizeHandleRef, isResizing } = useResizeHandle({
    direction: "horizontal",
    reverse: true,
    min: 320,
    max: Math.round(window.innerWidth * 0.6),
    initial: panelWidth,
    onResize: (px) => setPanelWidth(px),
  });

  const { handleRef: monitorResizeRef, isResizing: isMonitorResizing } = useResizeHandle({
    direction: "vertical",
    reverse: true,
    min: 60,
    max: 400,
    initial: monitorHeight,
    onResize: (px) => setMonitorHeight(px),
  });

  // Auto-open panel when a run starts
  useEffect(() => {
    if (activeRun) {
      setChatPopupOpen(true);
    }
  }, [activeRun?.runId, setChatPopupOpen]);

  // Find the selected node
  const selectedNode = activeRun && selectedNodeId
    ? (activeRun.nodes as RunNode[]).find((n) => n.id === selectedNodeId) ?? null
    : null;

  if (!activeRun) return null;
  if (!chatPopupOpen) return null;

  const selectedNodeLabel = selectedNode?.label || "";
  const isRunning = activeRun.state === "RUNNING";
  const showMonitor = activeTab === "chat" && isRunning;

  const totalCost = (activeRun.nodes as RunNode[]).reduce(
    (sum, n) => sum + (n.costUsd || 0), 0
  );
  const totalCostDisplay = formatCost(totalCost);

  // Preview shows the selected node's workingDir (team folder)
  const previewDir = selectedNode?.workingDir || null;

  return (
    <div
      className="execution-panel-right"
      style={{ width: `${panelWidth}px` }}
      data-testid="execution-panel"
    >
      {/* Resize handle on left edge */}
      <div
        ref={resizeHandleRef}
        className={`execution-panel-right__resize-handle ${isResizing ? "execution-panel-right__resize-handle--active" : ""}`}
        tabIndex={0}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize chat panel"
      />

      <div className="execution-panel-right__header">
        <div className="execution-panel-right__header-left">
          {/* Running indicator */}
          {isRunning && <span className="execution-panel-right__running-dot" />}
          <div className="execution-panel-right__tabs">
            <button
              className={`execution-panel-right__tab ${activeTab === "chat" ? "execution-panel-right__tab--active" : ""}`}
              onClick={() => setActiveTab("chat")}
              data-testid="tab-chat"
              type="button"
            >
              {t("execution.chat")}
            </button>
            <button
              className={`execution-panel-right__tab ${activeTab === "preview" ? "execution-panel-right__tab--active" : ""} ${!previewDir ? "execution-panel-right__tab--disabled" : ""}`}
              disabled={!previewDir}
              onClick={() => { setActiveTab("preview"); setPreviewRefreshKey((k) => k + 1); }}
              data-testid="tab-preview"
              data-tooltip={!previewDir ? t("execution.previewHint") : undefined}
              type="button"
            >
              {t("execution.preview")}
            </button>
          </div>
          {selectedNodeLabel && (
            <span className="execution-panel-right__node-label">{selectedNodeLabel}</span>
          )}
          {totalCostDisplay && (
            <span className="execution-panel-right__total-cost">
              {t("execution.totalCost", { cost: totalCostDisplay })}
            </span>
          )}
        </div>
        <div className="execution-panel-right__header-right">
          <CancelButton runId={activeRun.runId} runState={activeRun.state} />
          <button
            className="execution-panel-right__close-btn"
            onClick={() => setChatPopupOpen(false)}
            type="button"
            aria-label={t("common.close")}
            data-testid="popup-close-btn"
          >
            {"\u2715"}
          </button>
        </div>
      </div>

      {/* Activity Monitor — resizable top section, visible while running */}
      {showMonitor && (
        <>
          <div
            className="execution-panel-right__monitor"
            style={{ height: `${monitorHeight}px` }}
          >
            <ActivityMonitor
              activeTools={activeTools}
              activeAgents={activeAgents}
              alwaysShow
            />
          </div>
          <div
            ref={monitorResizeRef}
            className={`execution-panel-right__split-handle ${isMonitorResizing ? "execution-panel-right__split-handle--active" : ""}`}
            tabIndex={0}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize activity monitor"
          />
        </>
      )}

      <div className="execution-panel-right__content">
        {activeTab === "chat" && selectedNodeId && (
          <ChatTab runId={activeRun.runId} nodeId={selectedNodeId} />
        )}
        {activeTab === "preview" && previewDir && (
          <WorkspaceViewer key={`${previewRefreshKey}-${selectedNodeId}`} directoryPath={previewDir} />
        )}
      </div>
      {selectedNode && (() => {
        const selectedIndex = activeRun.nodes.findIndex((n: { id: string }) => n.id === selectedNode.id);
        const workflowId = activeRun.workflowId;
        const canResume =
          !!workflowId &&
          selectedIndex > 0 &&
          (selectedNode.state === "ERROR" || selectedNode.state === "COMPLETE");
        const handleResumeFromHere = canResume
          ? async () => {
              try {
                await useRunStore.getState().resumeRun(workflowId!, activeRun.runId, selectedIndex);
                useUIStore.getState().addToast({ type: "success", message: t("runs.resumeSuccess") });
              } catch {
                useUIStore.getState().addToast({ type: "error", message: t("runs.resumeFailed") });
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
