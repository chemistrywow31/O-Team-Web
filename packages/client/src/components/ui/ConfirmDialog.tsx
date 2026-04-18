import { useEffect, useRef } from "react";
import "./ConfirmDialog.css";

/** Props for the ConfirmDialog component. */
export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * ConfirmDialog renders a modal confirmation dialog.
 *
 * - Replaces native window.confirm() with a Graffiti-styled panel.
 * - variant="destructive" uses magenta for the confirm button.
 * - variant="default" uses acid green for the confirm button.
 * - Traps focus between cancel and confirm buttons.
 * - Escape key and backdrop click trigger onCancel.
 * - Renders nothing when open is false.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  onConfirm,
  onCancel,
}: ConfirmDialogProps): JSX.Element | null {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Auto-focus the confirm button when the dialog opens.
  useEffect(() => {
    if (open) {
      confirmRef.current?.focus();
    }
  }, [open]);

  // Close on Escape key.
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
      // Trap Tab between cancel and confirm buttons.
      if (e.key === "Tab") {
        const focusableElements = [cancelRef.current, confirmRef.current].filter(
          Boolean,
        ) as HTMLButtonElement[];
        if (focusableElements.length < 2) return;
        const first = focusableElements[0];
        const last = focusableElements[focusableElements.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const titleId = "confirm-dialog-title";
  const descId = "confirm-dialog-desc";
  const confirmClass =
    variant === "destructive"
      ? "confirm-dialog__btn confirm-dialog__btn--confirm-destructive"
      : "confirm-dialog__btn confirm-dialog__btn--confirm-default";

  return (
    <div
      className="confirm-dialog-overlay"
      onClick={onCancel}
      data-testid="confirm-dialog-overlay"
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
        data-testid="confirm-dialog"
      >
        <h2 id={titleId} className="confirm-dialog__title">
          {title}
        </h2>
        <p id={descId} className="confirm-dialog__message">
          {message}
        </p>
        <div className="confirm-dialog__actions">
          <button
            ref={cancelRef}
            type="button"
            className="confirm-dialog__btn confirm-dialog__btn--cancel"
            onClick={onCancel}
            data-testid="confirm-dialog-cancel"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={confirmClass}
            onClick={onConfirm}
            data-testid="confirm-dialog-confirm"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
