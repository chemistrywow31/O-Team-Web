import { useState, useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import styles from "./ChatInput.module.css";

/** Props for ChatInput component. */
export interface ChatInputProps {
  onSend: (text: string) => void;
  onStop?: () => void;
  showStop?: boolean;
  disabled?: boolean;
  placeholder?: string;
  defaultValue?: string;
}

/**
 * Chat message input with Enter-to-send, Shift+Enter for newline, and optional Stop button.
 *
 * Uses a textarea for multiline support. Clears input after sending.
 * Disabled state applies visual styling and prevents interaction.
 * When showStop is true, renders a red Stop button alongside the input.
 * When defaultValue changes, populates the textarea (for edit-last-message flow).
 */
export function ChatInput({
  onSend,
  onStop,
  showStop,
  disabled,
  placeholder,
  defaultValue,
}: ChatInputProps): JSX.Element {
  const { t } = useTranslation();
  const [value, setValue] = useState(defaultValue ?? "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // When defaultValue changes (edit-last-message flow), populate textarea and focus
  useEffect(() => {
    if (defaultValue !== undefined && defaultValue !== "") {
      setValue(defaultValue);
      textareaRef.current?.focus();
    }
  }, [defaultValue]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const trimmed = value.trim();
      if (trimmed) {
        onSend(trimmed);
        setValue("");
      }
    }
    // Shift+Enter: allow default (inserts newline)
  };

  return (
    <div className={styles.inputRow}>
      <textarea
        ref={textareaRef}
        className={`${styles.input} ${disabled ? styles.disabled : ""}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder || t("chat.placeholder")}
        data-testid="chat-input"
        rows={1}
      />
      {showStop && onStop && (
        <button
          className={styles.stopBtn}
          onClick={onStop}
          type="button"
          data-testid="chat-stop-btn"
        >
          {t("chat.stop")}
        </button>
      )}
    </div>
  );
}
