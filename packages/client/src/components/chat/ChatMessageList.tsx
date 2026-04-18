import { useRef, useEffect } from "react";
import type { ChatMessage } from "../../hooks/useChat";
import { ChatBubble } from "./ChatBubble";

/** Props for ChatMessageList component. */
export interface ChatMessageListProps {
  messages: ChatMessage[];
  onRetry?: (content: string) => void;
}

/**
 * Scrollable message list with auto-scroll behavior.
 *
 * Auto-scrolls to bottom on new messages unless the user
 * has manually scrolled up. Resumes auto-scroll when user
 * scrolls back to the bottom.
 */
export function ChatMessageList({ messages, onRetry }: ChatMessageListProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const userScrolled = useRef(false);

  const handleScroll = (): void => {
    const el = containerRef.current;
    if (!el) return;

    const threshold = 20;
    const isNearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - threshold;
    userScrolled.current = !isNearBottom;
  };

  useEffect(() => {
    if (!userScrolled.current && containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages.length]);

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      data-testid="chat-message-list"
      style={{
        flex: 1,
        overflowY: "auto",
        padding: "12px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {messages.map((msg) => (
        <ChatBubble
          key={msg.id}
          role={msg.role}
          contentType={msg.contentType}
          content={msg.content}
          toolName={msg.toolName}
          toolInput={msg.toolInput}
          streaming={msg.streaming}
          durationMs={msg.durationMs}
          costUsd={msg.costUsd}
          isError={msg.isError}
          interrupted={msg.interrupted}
          failed={msg.failed}
          onRetry={onRetry}
        />
      ))}
    </div>
  );
}
