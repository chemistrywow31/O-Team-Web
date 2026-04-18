import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useUIStore } from "../../stores/uiStore";
import "./ToastItem.css";

interface Toast {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  action?: { label: string; onClick: () => void };
  autoDismiss: number | false;
}

interface ToastItemProps {
  toast: Toast;
}

/**
 * Individual toast notification with type-based left border color,
 * dismiss button, optional action button, and auto-dismiss timer.
 */
export function ToastItem({ toast }: ToastItemProps): JSX.Element {
  const { t } = useTranslation();

  useEffect(() => {
    if (toast.autoDismiss === false) return;

    const timer = setTimeout(() => {
      useUIStore.getState().dismissToast(toast.id);
    }, toast.autoDismiss);

    return () => clearTimeout(timer);
  }, [toast.id, toast.autoDismiss]);

  const handleDismiss = (): void => {
    useUIStore.getState().dismissToast(toast.id);
  };

  const handleAction = (): void => {
    if (toast.action) {
      toast.action.onClick();
      useUIStore.getState().dismissToast(toast.id);
    }
  };

  return (
    <div className={`toast-item toast-item--${toast.type}`} role="status">
      <span className="toast-item__message">{toast.message}</span>
      {toast.action && (
        <button
          className="toast-item__action"
          onClick={handleAction}
          type="button"
        >
          {toast.action.label}
        </button>
      )}
      <button
        className="toast-item__dismiss"
        onClick={handleDismiss}
        type="button"
        aria-label={t("toast.dismiss")}
      >
        &times;
      </button>
    </div>
  );
}
