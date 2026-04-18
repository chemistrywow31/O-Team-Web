export interface NodeConfig {
  command: string;
  workingDir: string;
  readPaths: string[];
  writePaths: string[];
  autoProceed: boolean;
  timeoutSeconds: number;
  envOverrides: Record<string, string>;
  /** Default prompt prepended to the CLI invocation for this node. */
  prompt: string;
  /** Optional per-node model override (forwarded as --model to the CLI). */
  model?: string;
  /** Optional per-node effort level (set via CLAUDE_CODE_EFFORT_LEVEL env). */
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
}

export interface WorkflowNode {
  id: string;
  teamId: string;
  teamSlug: string;
  label: string;
  position: { x: number; y: number };
  config: NodeConfig;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
}

export interface Workflow {
  _id: string;
  name: string;
  description: string;
  isTemplate: boolean;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  createdAt: Date;
  updatedAt: Date;
}
