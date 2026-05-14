import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRunStore } from "../../stores/runStore";
import { useUIStore } from "../../stores/uiStore";
import { useWorkflowStore } from "../../stores/workflowStore";
import { useResizeHandle } from "../../hooks/useResizeHandle";
import { NodeConfigForm } from "./NodeConfigForm";
import { RunSetupPanel } from "./RunSetupPanel";
import { LiveRunPanel } from "./LiveRunPanel";
import "./WorkflowRightPanel.css";

type RightTab = "config" | "run" | "live";

interface WorkflowRightPanelProps {
  /** Called when the user requests to start a run (via Toolbar primary CTA). */
  requestRunTab?: boolean;
  onRunTabSeen?: () => void;
}

/**
 * WorkflowRightPanel — the unified, always-visible right panel.
 *
 * Holds three tabs in a single fixed position:
 *   - Config: node configuration form (when a node is selected)
 *   - Run: pre-run setup (mode, task name, initial input)
 *   - Live: activity monitor + chat + node actions (when a run is active)
 *
 * Auto-switches to Live when a run starts, and to Config when a node
 * is selected (unless the user has manually picked a tab).
 */
export function WorkflowRightPanel({
  requestRunTab,
  onRunTabSeen,
}: WorkflowRightPanelProps): JSX.Element {
  const { t } = useTranslation();
  const activeRun = useRunStore((s) => s.activeRun);
  const selectedNodeId = useUIStore((s) => s.selectedNodeId);
  const nodes = useWorkflowStore((s) => s.nodes);
  const hasSelectedNode = !!selectedNodeId && nodes.some((n) => n.id === selectedNodeId);
  const isExecutionMode = activeRun !== null;

  const [tab, setTab] = useState<RightTab>("run");
  const [userPickedTab, setUserPickedTab] = useState(false);
  const [panelWidth, setPanelWidth] = useState(380);

  const { handleRef: resizeHandleRef, isResizing } = useResizeHandle({
    direction: "horizontal",
    reverse: true,
    min: 320,
    max: Math.round(window.innerWidth * 0.55),
    initial: panelWidth,
    onResize: (px) => setPanelWidth(px),
  });

  // Auto-switch tabs based on context (unless user picked one)
  useEffect(() => {
    if (userPickedTab) return;
    if (isExecutionMode) {
      setTab("live");
    } else if (hasSelectedNode) {
      setTab("config");
    } else {
      setTab("run");
    }
  }, [isExecutionMode, hasSelectedNode, userPickedTab]);

  // Handle external request to open Run tab (toolbar primary CTA)
  useEffect(() => {
    if (requestRunTab) {
      setTab("run");
      setUserPickedTab(true);
      onRunTabSeen?.();
    }
  }, [requestRunTab, onRunTabSeen]);

  // Reset to auto mode when execution ends
  useEffect(() => {
    if (!isExecutionMode && userPickedTab && tab === "live") {
      setUserPickedTab(false);
    }
  }, [isExecutionMode, userPickedTab, tab]);

  const handleTabClick = (t: RightTab): void => {
    setTab(t);
    setUserPickedTab(true);
  };

  return (
    <aside
      className="wf-right"
      style={{ width: panelWidth }}
      data-testid="workflow-right-panel"
    >
      <div
        ref={resizeHandleRef}
        className={`wf-right__resize${isResizing ? " wf-right__resize--active" : ""}`}
        role="separator"
        aria-orientation="vertical"
        tabIndex={0}
      />

      <div className="wf-right__tabs">
        <button
          className={`wf-right__tab${tab === "config" ? " wf-right__tab--active" : ""}${!hasSelectedNode ? " wf-right__tab--muted" : ""}`}
          onClick={() => handleTabClick("config")}
          type="button"
          data-testid="tab-config"
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="8" cy="8" r="2" />
            <path d="M13 10a5 5 0 0 1-2 2m-6 0a5 5 0 0 1-2-2m0-4a5 5 0 0 1 2-2m6 0a5 5 0 0 1 2 2" strokeDasharray="1.5 2" />
          </svg>
          <span>{t("workflow.tabConfigTitle")}</span>
        </button>
        <button
          className={`wf-right__tab${tab === "run" ? " wf-right__tab--active" : ""}`}
          onClick={() => handleTabClick("run")}
          type="button"
          data-testid="tab-run"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <polygon points="4,3 13,8 4,13" />
          </svg>
          <span>{t("workflow.tabRun")}</span>
        </button>
        <button
          className={`wf-right__tab${tab === "live" ? " wf-right__tab--active" : ""}${isExecutionMode ? " wf-right__tab--live" : ""}`}
          onClick={() => handleTabClick("live")}
          disabled={!isExecutionMode}
          type="button"
          data-testid="tab-live"
        >
          {isExecutionMode ? (
            <span className="wf-right__tab-pulse" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M4 3h8v10H4z" />
              <path d="M6 6h4M6 8h3" />
            </svg>
          )}
          <span>{t("workflow.tabLive")}</span>
        </button>
      </div>

      <div className="wf-right__body">
        {tab === "config" && (
          <>
            {hasSelectedNode ? (
              <NodeConfigForm nodeId={selectedNodeId!} />
            ) : (
              <RightPanelEmpty
                icon="◌"
                title={t("workflow.configEmptyTitle")}
                sub={t("workflow.configEmptySub")}
              />
            )}
          </>
        )}

        {tab === "run" && <RunSetupPanel />}

        {tab === "live" && (
          <>
            {isExecutionMode ? (
              <LiveRunPanel />
            ) : (
              <RightPanelEmpty
                icon="⌁"
                title={t("workflow.liveEmptyTitle")}
                sub={t("workflow.liveEmptySub")}
              />
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function RightPanelEmpty({
  icon,
  title,
  sub,
}: {
  icon: string;
  title: string;
  sub: string;
}): JSX.Element {
  return (
    <div className="wf-right__empty">
      <div className="wf-right__empty-icon" aria-hidden="true">
        {icon}
      </div>
      <p className="wf-right__empty-title">{title}</p>
      <p className="wf-right__empty-sub">{sub}</p>
    </div>
  );
}
