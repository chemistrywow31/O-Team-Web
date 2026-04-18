import { memo } from "react";
import { BaseEdge, getSmoothStepPath } from "@xyflow/react";
import type { EdgeProps } from "@xyflow/react";
import { useRunStore } from "../../stores/runStore";
import "./AgentEdge.css";

/** Default dark edge color when no run is active or node is idle. */
const COLOR_DEFAULT = "#444";
/** Acid color for edges whose source node is currently RUNNING. */
const COLOR_RUNNING = "#C8FF00";
/** Cyan color for edges whose source node is COMPLETE. */
const COLOR_COMPLETE = "#00E5FF";

/**
 * Map a source node's execution state to an edge color.
 *
 * Returns Acid (#C8FF00) when RUNNING, Cyan (#00E5FF) when COMPLETE,
 * and dark (#444) for all other states or when no active run exists.
 */
function getEdgeColor(sourceState: string | undefined): string {
  switch (sourceState) {
    case "RUNNING":
      return COLOR_RUNNING;
    case "COMPLETE":
      return COLOR_COMPLETE;
    default:
      return COLOR_DEFAULT;
  }
}

/**
 * Custom React Flow edge that colors based on the source node's execution state.
 *
 * Uses getSmoothStepPath for path computation and renders via BaseEdge.
 * Reads activeRun from runStore to determine the source node's current state.
 */
function AgentEdgeComponent(props: EdgeProps): JSX.Element {
  const {
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    source,
  } = props;

  const activeRun = useRunStore((s) => s.activeRun);

  const sourceNode = activeRun?.nodes.find((n) => n.id === source);
  const color = getEdgeColor(sourceNode?.state);

  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      style={{ stroke: color, strokeWidth: 2 }}
    />
  );
}

export const AgentEdge = memo(AgentEdgeComponent);
