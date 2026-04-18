import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import "./UndoToast.css";

/** Props for the UndoToast component. */
export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Auto-dismissing toast with Undo action button.
 *
 * Dismisses automatically after `durationMs` (default 3000ms).
 * User can click Undo to revert the action before dismissal.
 */
export function UndoToast({
  message,
  onUndo,
  onDismiss,
  durationMs = 3000,
}: UndoToastProps): JSX.Element {
  const { t } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [onDismiss, durationMs]);

  return (
    <div className="undo-toast" role="alert">
      <span className="undo-toast__message">{message}</span>
      <button className="undo-toast__btn" onClick={onUndo} type="button">
        {t("common.undo")}
      </button>
    </div>
  );
}
