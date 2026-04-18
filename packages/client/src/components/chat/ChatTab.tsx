import { useState, useCallback } from "react";
import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { RunNode } from "@o-team/shared";
import { useChat } from "../../hooks/useChat";
import { useRunStore } from "../../stores/runStore";
import { ChatMessageList } from "./ChatMessageList";
import { ChatInput } from "./ChatInput";
import styles from "./ChatTab.module.css";

/** Props for ChatTab component. */
export interface ChatTabProps {
  runId: string;
  nodeId: string;
}

/**
 * Primary execution view rendering chat message list, follow-up input, and approve button.
 *
 * Shown from node start (not just PAUSED_FOR_REVIEW). Uses useChat hook for
 * structured JSON stream events. Step-by-step nodes show Approve button and
 * follow-up input after chat:complete. Auto-proceed nodes display without controls.
 *
 * When a node is PAUSED_FOR_REVIEW with no messages (first node waiting for
 * initial input), shows an initial requirements input prompt.
 *
 * Supports cancel/interrupt via Stop button (shown while isExecuting) and
 * edit-last-message via Escape key when not executing.
 */
export function ChatTab({ runId, nodeId }: ChatTabProps): JSX.Element {
  const { t } = useTranslation();
  const {
    messages,
    sendMessage,
    isSending,
    isComplete,
    isExecuting,
    cancelCurrentPrompt,
    editLastMessage,
  } = useChat(runId, nodeId);
  const activeRun = useRunStore((s) => s.activeRun);
  const selectedRun = useRunStore((s) => s.selectedRun);

  // Text to pre-fill input with when edit-last-message is triggered
  const [editText, setEditText] = useState<string>("");

  // Find the current node to check state and autoProceed. Prefer activeRun
  // (canvas execution) but fall back to selectedRun (history / chain detail)
  // so the same component works in both contexts.
  const runForNode = activeRun?.runId === runId
    ? activeRun
    : selectedRun?.runId === runId
      ? selectedRun
      : null;
  const node = runForNode?.nodes.find((n: RunNode) => n.id === nodeId) ?? null;
  const isPaused = node?.state === "PAUSED_FOR_REVIEW";
  const isAutoProceed = node?.autoProceed ?? false;

  // First-node waiting for initial input: paused with no messages
  const isWaitingForInput = isPaused && messages.length === 0;

  // Show input bar when: paused for review AND not auto-proceed
  const showInput = isPaused && !isAutoProceed;

  const handleSend = (text: string): void => {
    setEditText("");
    void sendMessage(text);
  };

  const handleStop = useCallback((): void => {
    void cancelCurrentPrompt();
  }, [cancelCurrentPrompt]);

  const handleRetry = useCallback((content: string): void => {
    void sendMessage(content);
  }, [sendMessage]);

  const handleEditLastMessage = useCallback(async (): Promise<void> => {
    const text = await editLastMessage();
    if (text !== null) {
      setEditText(text);
    }
  }, [editLastMessage]);

  // Escape key handler: cancel if executing, edit last if complete
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>): void => {
      if (e.key === "Escape") {
        if (isExecuting) {
          void cancelCurrentPrompt();
        } else if (isComplete) {
          void handleEditLastMessage();
        }
      }
    },
    [isExecuting, isComplete, cancelCurrentPrompt, handleEditLastMessage]
  );

  // Determine input placeholder based on state
  const inputPlaceholder = isWaitingForInput
    ? t("chat.initialInputPlaceholder")
    : isComplete
      ? t("chat.promptPlaceholder")
      : t("chat.placeholder");

  return (
    <div
      className={styles.container}
      data-testid="chat-tab"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      {/* Initial input welcome message */}
      {isWaitingForInput && (
        <div className={styles.welcomeMessage}>
          <div className={styles.welcomeIcon}>{">"}_</div>
          <div className={styles.welcomeText}>{t("chat.initialInputWelcome")}</div>
        </div>
      )}

      {/* Chat messages */}
      {messages.length > 0 && <ChatMessageList messages={messages} onRetry={handleRetry} />}

      {/* Empty state for non-waiting nodes with no messages */}
      {!isWaitingForInput && messages.length === 0 && (
        <div className={styles.emptyState}>
          <div className={styles.emptyText}>{t("chat.waiting")}</div>
        </div>
      )}

      {showInput && (
        <div className={styles.inputBar}>
          <ChatInput
            onSend={handleSend}
            onStop={handleStop}
            showStop={isExecuting}
            disabled={isSending || isExecuting}
            placeholder={inputPlaceholder}
            defaultValue={editText}
          />
        </div>
      )}
    </div>
  );
}
