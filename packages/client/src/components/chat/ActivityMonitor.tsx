import { useTranslation } from "react-i18next";
import type { ActiveTool, ActiveAgent } from "../../hooks/useChat";
import styles from "./ActivityMonitor.module.css";

/** Props for ActivityMonitor component. */
export interface ActivityMonitorProps {
  activeTools: ActiveTool[];
  activeAgents: ActiveAgent[];
  /** When true, show idle state instead of hiding completely */
  alwaysShow?: boolean;
}

/** Tool category icons for common claude CLI tools. */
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

/** Agent type icons for display. */
const AGENT_TYPE_ICONS: Record<string, string> = {
  "general-purpose": "\uD83E\uDD16",
  "Explore": "\uD83D\uDD2D",
  "Plan": "\uD83D\uDCCB",
  "Backend Engineer": "\u2699\uFE0F",
  "Frontend Engineer": "\uD83C\uDFA8",
};

/** Extract a human-readable detail string from tool input. */
function getToolDetail(toolName: string, toolInput?: Record<string, unknown>): string | null {
  if (!toolInput) return null;

  switch (toolName) {
    case "Read":
    case "Write":
    case "Edit":
      if (toolInput.file_path) return shortenPath(String(toolInput.file_path));
      break;
    case "Bash":
      if (toolInput.command) {
        const cmd = String(toolInput.command);
        return cmd.length > 60 ? cmd.slice(0, 57) + "..." : cmd;
      }
      break;
    case "Glob":
      if (toolInput.pattern) return String(toolInput.pattern);
      break;
    case "Grep":
      if (toolInput.pattern) return `/${String(toolInput.pattern)}/`;
      break;
    case "WebSearch":
      if (toolInput.query) return String(toolInput.query);
      break;
    case "WebFetch":
      if (toolInput.url) {
        const url = String(toolInput.url);
        return url.length > 50 ? url.slice(0, 47) + "..." : url;
      }
      break;
    case "Agent":
      if (toolInput.description) return String(toolInput.description);
      break;
  }
  return null;
}

/** Shorten an absolute path to show only the last 2 segments. */
function shortenPath(p: string): string {
  const parts = p.split("/").filter(Boolean);
  if (parts.length <= 2) return p;
  return ".../" + parts.slice(-2).join("/");
}

/**
 * Activity monitor showing active subagents and direct tool activity.
 *
 * When subagents are running, shows agent cards with name, last tool, and token count.
 * When only direct tools are active (no subagents), shows tool chips with detail info.
 * When alwaysShow is true, shows an idle state when no activity.
 */
export function ActivityMonitor({ activeTools, activeAgents, alwaysShow }: ActivityMonitorProps): JSX.Element {
  const { t } = useTranslation();
  const hasActivity = activeTools.length > 0 || activeAgents.length > 0;

  if (!hasActivity && !alwaysShow) return <></>;

  return (
    <div className={styles.monitor} data-testid="activity-monitor">
      <div className={styles.header}>
        <span className={hasActivity ? styles.statusDot : styles.statusDotIdle} />
        <span className={styles.label}>{t("chat.activity")}</span>
      </div>

      {/* Agent groups */}
      {activeAgents.length > 0 && (
        <div className={styles.agentList}>
          {activeAgents.map((agent) => (
            <div key={agent.taskId} className={styles.agentCard}>
              <div className={styles.agentHeader}>
                <span className={styles.agentIcon}>
                  {AGENT_TYPE_ICONS[agent.agentType] || "\uD83E\uDD16"}
                </span>
                <span className={styles.agentName}>{agent.agentName}</span>
                {agent.status === "running" && <span className={styles.pulse} />}
              </div>
              <div className={styles.agentDetail}>
                {agent.description && (
                  <span className={styles.agentDescription}>{agent.description}</span>
                )}
                {agent.lastTool && (
                  <span className={styles.agentTool}>
                    {TOOL_ICONS[agent.lastTool] || "\uD83D\uDD27"} {agent.lastTool}
                  </span>
                )}
                {agent.tokenCount !== undefined && agent.tokenCount > 0 && (
                  <span className={styles.agentTokens}>
                    {agent.tokenCount.toLocaleString()} tokens
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Direct tool activity (shown with detail info) */}
      {activeTools.length > 0 && activeAgents.length === 0 && (
        <div className={styles.toolList}>
          {activeTools.map((tool) => {
            const detail = getToolDetail(tool.toolName, tool.toolInput);
            return (
              <div key={tool.toolName} className={styles.toolRow}>
                <span className={styles.toolChip}>
                  <span className={styles.toolIcon}>
                    {TOOL_ICONS[tool.toolName] || "\uD83D\uDD27"}
                  </span>
                  <span className={styles.toolName}>{tool.toolName}</span>
                  <span className={styles.pulse} />
                </span>
                {detail && <span className={styles.toolDetail}>{detail}</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* Idle state */}
      {!hasActivity && alwaysShow && (
        <div className={styles.idle}>{t("chat.monitorIdle")}</div>
      )}
    </div>
  );
}
