import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import "./NameDialog.css";

/** Props for the NameDialog component. */
export interface NameDialogProps {
  defaultName?: string;
  title: string;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}

/**
 * NameDialog renders a modal dialog for entering a workflow name.
 *
 * Used for both "Save Workflow" and "Save as Template" flows.
 * Supports Enter to submit and Escape to cancel.
 */
export function NameDialog({
  defaultName = "",
  title,
  onConfirm,
  onCancel,
}: NameDialogProps): JSX.Element {
  const { t } = useTranslation();
  const [name, setName] = useState(defaultName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (): void => {
    const trimmed = name.trim();
    if (trimmed) {
      onConfirm(trimmed);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <div
      className="name-dialog__overlay"
      onClick={onCancel}
      data-testid="name-dialog-overlay"
    >
      <div
        className="name-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-label={title}
      >
        <h2 className="name-dialog__title">{title}</h2>
        <input
          ref={inputRef}
          type="text"
          className="name-dialog__input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("canvas.enterName")}
          aria-label={t("canvas.workflowName")}
        />
        <div className="name-dialog__actions">
          <button
            type="button"
            className="name-dialog__btn name-dialog__btn--secondary"
            onClick={onCancel}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="name-dialog__btn name-dialog__btn--primary"
            onClick={handleSubmit}
            disabled={!name.trim()}
          >
            {t("common.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
