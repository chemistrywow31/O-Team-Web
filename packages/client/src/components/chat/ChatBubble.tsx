import { useTranslation } from "react-i18next";
import styles from "./ChatBubble.module.css";

/** Props for ChatBubble component. */
export interface ChatBubbleProps {
  role: "user" | "assistant" | "system";
  contentType: "text" | "tool_use" | "complete";
  content: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  streaming?: boolean;
  durationMs?: number;
  costUsd?: number;
  numTurns?: number;
  isError?: boolean;
  interrupted?: boolean;
  failed?: boolean;
  onRetry?: (content: string) => void;
}

/**
 * Renders a single chat message bubble with role-based alignment.
 *
 * Supports three content types:
 * - text: User/assistant text messages with streaming cursor
 * - tool_use: Tool invocation indicators with wrench icon (monitor only)
 * - complete: Execution completion status with duration, cost, and turns
 */
export function ChatBubble({
  role,
  contentType,
  content,
  toolName,
  streaming,
  durationMs,
  costUsd,
  numTurns,
  isError,
  interrupted,
  failed,
  onRetry,
}: ChatBubbleProps): JSX.Element {
  const { t } = useTranslation();

  if (contentType === "tool_use") {
    return (
      <div className={`${styles.bubble} ${styles.toolUse}`} data-testid="chat-bubble" data-role="tool">
        <div className={styles.toolIndicator}>
          <span className={styles.toolIcon}>{"\uD83D\uDD27"}</span>
          <span className={styles.toolName}>{toolName || "Tool"}</span>
        </div>
      </div>
    );
  }

  if (contentType === "complete") {
    return (
      <div
        className={`${styles.bubble} ${styles.complete} ${isError ? styles.completeError : ""}`}
        data-testid="chat-bubble"
        data-role="system"
      >
        <div className={styles.completeInfo}>
          {isError ? t("chat.executionError") : t("chat.executionComplete")}
          <span className={styles.completeStats}>
            {durationMs !== undefined && (
              <span className={styles.completeStat}>
                {(durationMs / 1000).toFixed(1)}s
              </span>
            )}
            {costUsd !== undefined && costUsd > 0 && (
              <span className={styles.completeStat}>
                ${costUsd.toFixed(4)}
              </span>
            )}
            {numTurns !== undefined && numTurns > 0 && (
              <span className={styles.completeStat}>
                {numTurns} {numTurns === 1 ? "turn" : "turns"}
              </span>
            )}
          </span>
        </div>
      </div>
    );
  }

  // Default: text content
  const bubbleClass = `${styles.bubble} ${role === "user" ? styles.user : styles.assistant} ${failed ? styles.failed : ""}`;
  const roleLabel = role === "user" ? t("chat.you") : t("chat.agent");

  return (
    <div className={bubbleClass} data-testid="chat-bubble" data-role={role}>
      <div className={styles.roleLabel}>{roleLabel}</div>
      <div className={styles.content}>
        {content}
        {streaming && <span className={styles.cursor}>_</span>}
        {interrupted && role === "assistant" && (
          <span className={styles.interrupted}>{" "}({t("chat.interrupted")})</span>
        )}
        {failed && (
          <span className={styles.failedLabel}>{" "}{t("chat.sendFailed")}</span>
        )}
      </div>
      {failed && onRetry && (
        <button
          className={styles.retryButton}
          onClick={() => onRetry(content)}
          aria-label={t("chat.retry")}
          title={t("chat.retry")}
        >
          {"↻"} {t("chat.retry")}
        </button>
      )}
    </div>
  );
}
