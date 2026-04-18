import { useUIStore } from "../stores/uiStore";

interface ToastOptions {
  type: "success" | "error" | "info" | "warning";
  message: string;
  action?: { label: string; onClick: () => void };
  autoDismiss?: number | false;
}

/**
 * Show a toast notification.
 *
 * Works outside React components by accessing uiStore directly via getState().
 * Can be called from Socket.IO handlers, API utilities, or any module.
 */
function showToast(options: ToastOptions): void {
  useUIStore.getState().addToast(options);
}

/**
 * Global toast helper with convenience methods.
 *
 * Usage:
 *   toast({ type: "success", message: "Saved!" })
 *   toast.success("Saved!")
 *   toast.error("Something went wrong")
 *   toast.info("Processing...")
 *   toast.warning("Disk space low")
 */
export const toast = Object.assign(showToast, {
  success: (message: string): void => showToast({ type: "success", message }),
  error: (message: string): void => showToast({ type: "error", message }),
  info: (message: string): void => showToast({ type: "info", message }),
  warning: (message: string): void => showToast({ type: "warning", message }),
});
