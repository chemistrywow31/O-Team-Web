import type { RunState, NodeState } from "@o-team/shared";
import styles from "./RunStatusIcon.module.css";

/** Color mapping for each RunState and NodeState value. */
export const STATE_COLORS: Record<RunState | NodeState, string> = {
  COMPLETE: "#00E5FF",
  ERROR: "#FF2D78",
  CANCELLED: "#666",
  RUNNING: "#C8FF00",
  PAUSED: "#FF2D78",
  PENDING: "#444",
  CHECKING: "#FF6B00",
  PAUSED_FOR_REVIEW: "#FF2D78",
  SKIPPED: "#444",
};

/** Unicode icon mapping for each state. */
const ICON_MAP: Record<RunState | NodeState, string> = {
  COMPLETE: "\u2713",
  ERROR: "\u2717",
  CANCELLED: "\u2298",
  RUNNING: "\u25CF",
  PAUSED: "\u23F8",
  PENDING: "\u25CB",
  CHECKING: "\u25CF",
  PAUSED_FOR_REVIEW: "\u23F8",
  SKIPPED: "\u2298",
};

/** CSS class name mapping for each state. */
const STATE_CLASS_MAP: Record<RunState | NodeState, string> = {
  COMPLETE: styles.complete,
  ERROR: styles.error,
  CANCELLED: styles.cancelled,
  RUNNING: styles.running,
  PAUSED: styles.paused,
  PENDING: styles.pending,
  CHECKING: styles.checking,
  PAUSED_FOR_REVIEW: styles.pausedForReview,
  SKIPPED: styles.skipped,
};

export interface RunStatusIconProps {
  state: RunState | NodeState;
  size?: "sm" | "md";
}

/** Reusable status icon component for RunState and NodeState. */
export function RunStatusIcon({ state, size = "sm" }: RunStatusIconProps): JSX.Element {
  const sizeClass = size === "md" ? styles.md : styles.sm;
  const stateClass = STATE_CLASS_MAP[state] || "";

  return (
    <span
      className={`${styles.icon} ${sizeClass} ${stateClass}`}
      role="img"
      aria-label={state}
    >
      {ICON_MAP[state] || "\u25CB"}
    </span>
  );
}
