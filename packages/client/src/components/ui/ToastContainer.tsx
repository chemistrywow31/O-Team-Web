import { useUIStore } from "../../stores/uiStore";
import { ToastItem } from "./ToastItem";

/**
 * Fixed-position container at bottom-right rendering the toast notification stack.
 *
 * Renders max 3 toasts with column-reverse ordering (newest at bottom).
 * Uses aria-live="polite" for screen reader announcements.
 */
export function ToastContainer(): JSX.Element {
  const toasts = useUIStore((s) => s.toasts);

  return (
    <div
      className="toast-container"
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: 24,
        right: 24,
        zIndex: 1000,
        display: "flex",
        flexDirection: "column-reverse",
        gap: 8,
      }}
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
