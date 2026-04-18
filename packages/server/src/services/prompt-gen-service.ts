import { execFile } from "child_process";
import { promisify } from "util";
import type { WorkflowNode, WorkflowEdge } from "@o-team/shared";
import { WorkflowService } from "./workflow-service.js";
import { TeamService } from "./team-service.js";
import { ServiceError } from "../utils/service-error.js";

const execFileAsync = promisify(execFile);

/** Maximum characters of team CLAUDE.md to include in meta-prompt. */
const MAX_CLAUDE_MD_LENGTH = 2000;

/** Timeout for claude -p subprocess (2 minutes). */
const CLAUDE_TIMEOUT_MS = 120_000;

/**
 * Node descriptor prepared for meta-prompt assembly.
 */
export interface MetaPromptNode {
  nodeId: string;
  label: string;
  position: "first" | "middle" | "last";
  teamClaudeMd: string;
  upstreamContext: Array<{ label: string; prompt: string }>;
}

/**
 * Service for generating contextual prompts for workflow pipeline nodes.
 *
 * Assembles a meta-prompt containing workflow objective, team CLAUDE.md content,
 * pipeline topology, and existing node prompts, then spawns `claude -p` to
 * generate contextual prompts for specified (or all empty) nodes.
 */
export class PromptGenService {
  /**
   * Generate prompts for nodes in a workflow.
   *
   * @param workflowId - Workflow to generate prompts for
   * @param nodeIds - Optional list of specific node IDs; if omitted, generates for all empty-prompt nodes
   * @param objective - Optional objective override; falls back to workflow name + description
   * @returns Array of { nodeId, prompt } for each generated prompt
   * @throws ServiceError NO_OBJECTIVE (400) if no objective can be determined
   * @throws ServiceError GENERATION_FAILED (500) if claude -p fails
   */
  static async generatePrompts(
    workflowId: string,
    nodeIds?: string[],
    objective?: string,
  ): Promise<Array<{ nodeId: string; prompt: string }>> {
    const workflow = await WorkflowService.getById(workflowId);

    // Determine objective
    let resolvedObjective: string;
    if (objective && objective.trim()) {
      resolvedObjective = objective.trim();
    } else {
      const parts = [workflow.name, workflow.description].filter(
        (s) => s && s.trim(),
      );
      if (parts.length === 0) {
        throw new ServiceError(
          "NO_OBJECTIVE",
          "Workflow has no name or description. Please provide an objective.",
          400,
        );
      }
      resolvedObjective = parts.join(": ");
    }

    // Compute topological order
    const orderedNodes = PromptGenService.resolveTopologicalOrder(
      workflow.nodes,
      workflow.edges,
    );

    // Determine target nodes
    let targetNodes: WorkflowNode[];
    if (nodeIds && nodeIds.length > 0) {
      const nodeIdSet = new Set(nodeIds);
      targetNodes = orderedNodes.filter((n) => nodeIdSet.has(n.id));
    } else {
      targetNodes = orderedNodes.filter(
        (n) => !n.config.prompt || n.config.prompt.trim() === "",
      );
    }

    if (targetNodes.length === 0) {
      return [];
    }

    // Build meta-prompt node descriptors
    const metaNodes: MetaPromptNode[] = [];
    for (const node of targetNodes) {
      // Load team CLAUDE.md
      let teamClaudeMd = "No team instructions available.";
      try {
        const team = await TeamService.getById(node.teamId);
        if (team.claudeMdFull && team.claudeMdFull.trim()) {
          teamClaudeMd = team.claudeMdFull;
        }
      } catch {
        // Team not found or error — use fallback
      }

      const position = PromptGenService.determinePosition(
        node.id,
        workflow.edges,
      );

      // Collect upstream context
      const upstreamContext: Array<{ label: string; prompt: string }> = [];
      if (position !== "first") {
        // Find nodes that are upstream of this node
        const incomingSources = new Set(
          workflow.edges
            .filter((e) => e.target === node.id)
            .map((e) => e.source),
        );
        for (const orderedNode of orderedNodes) {
          if (incomingSources.has(orderedNode.id)) {
            const prompt = orderedNode.config.prompt || "";
            upstreamContext.push({
              label: orderedNode.label,
              prompt,
            });
          }
        }
      }

      metaNodes.push({
        nodeId: node.id,
        label: node.label,
        position,
        teamClaudeMd,
        upstreamContext,
      });
    }

    // Assemble and call claude -p
    const metaPrompt = PromptGenService.assembleMetaPrompt(
      resolvedObjective,
      metaNodes,
    );

    try {
      const { stdout, stderr } = await execFileAsync(
        "claude",
        ["-p", metaPrompt, "--output-format", "json"],
        {
          env: { ...process.env },
          timeout: CLAUDE_TIMEOUT_MS,
        },
      );

      // Parse response
      let parsed: unknown;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        throw new ServiceError(
          "GENERATION_FAILED",
          `Prompt generation failed: Could not parse response as JSON. ${stderr || ""}`.trim(),
          500,
        );
      }

      // Extract prompts array
      let prompts: Array<{ nodeId: string; prompt: string }>;
      if (
        parsed &&
        typeof parsed === "object" &&
        "prompts" in parsed &&
        Array.isArray((parsed as { prompts: unknown }).prompts)
      ) {
        prompts = (parsed as { prompts: Array<{ nodeId: string; prompt: string }> }).prompts;
      } else if (Array.isArray(parsed)) {
        prompts = parsed as Array<{ nodeId: string; prompt: string }>;
      } else {
        throw new ServiceError(
          "GENERATION_FAILED",
          "Prompt generation failed: Unexpected response format",
          500,
        );
      }

      return prompts;
    } catch (err) {
      if (err instanceof ServiceError) {
        throw err;
      }
      const message = err instanceof Error ? err.message : String(err);
      throw new ServiceError(
        "GENERATION_FAILED",
        `Prompt generation failed: ${message}`,
        500,
      );
    }
  }

  /**
   * Assemble a meta-prompt that instructs Claude to generate node prompts.
   *
   * @param objective - The pipeline objective
   * @param nodes - Array of node descriptors with position, team CLAUDE.md, and upstream context
   * @returns The assembled meta-prompt string
   */
  static assembleMetaPrompt(
    objective: string,
    nodes: MetaPromptNode[],
  ): string {
    const sections: string[] = [
      "You are helping design prompts for nodes in an AI agent pipeline.",
      "",
      "## Pipeline Objective",
      objective,
      "",
      "## Nodes to Generate Prompts For",
      "",
    ];

    for (const node of nodes) {
      sections.push(`### Node: ${node.label} (ID: ${node.nodeId})`);
      sections.push(`Position: ${node.position} node in pipeline`);
      sections.push("Team Capabilities (from CLAUDE.md):");

      const truncatedMd =
        node.teamClaudeMd.length > MAX_CLAUDE_MD_LENGTH
          ? node.teamClaudeMd.slice(0, MAX_CLAUDE_MD_LENGTH) + "..."
          : node.teamClaudeMd;
      sections.push(truncatedMd);
      sections.push("");

      if (node.position !== "first" && node.upstreamContext.length > 0) {
        sections.push("Upstream context:");
        for (const upstream of node.upstreamContext) {
          sections.push(`- ${upstream.label}: ${upstream.prompt}`);
        }
        sections.push("");
      }
    }

    sections.push("---");
    sections.push("");
    sections.push(
      "Generate a focused, actionable prompt for each node listed above. Each prompt should:",
    );
    sections.push("1. Reference the pipeline objective");
    sections.push("2. Be specific to the team's capabilities");
    sections.push(
      "3. For first nodes: Include instructions to write output.md as handoff for the next team",
    );
    sections.push(
      "4. For middle nodes: Reference reading input.md from upstream and writing output.md for downstream",
    );
    sections.push(
      "5. For last nodes: Reference reading input.md and focus on producing the final deliverable",
    );
    sections.push("");
    sections.push(
      'Return your response as a JSON object with this exact structure:',
    );
    sections.push(
      '{"prompts": [{"nodeId": "<id>", "prompt": "<generated prompt>"}]}',
    );
    sections.push("");
    sections.push(
      "Return ONLY the JSON object, no markdown fences, no explanation.",
    );

    return sections.join("\n");
  }

  /**
   * Resolve topological order of nodes using Kahn's BFS algorithm.
   * Disconnected nodes are appended at the end.
   *
   * @param nodes - Array of workflow nodes
   * @param edges - Array of workflow edges
   * @returns Nodes in topological order
   */
  static resolveTopologicalOrder(
    nodes: WorkflowNode[],
    edges: WorkflowEdge[],
  ): WorkflowNode[] {
    const nodeMap = new Map<string, WorkflowNode>();
    for (const node of nodes) {
      nodeMap.set(node.id, node);
    }

    // Build adjacency and in-degree
    const inDegree = new Map<string, number>();
    const adjacency = new Map<string, string[]>();

    for (const node of nodes) {
      inDegree.set(node.id, 0);
      adjacency.set(node.id, []);
    }

    for (const edge of edges) {
      const targets = adjacency.get(edge.source);
      if (targets) {
        targets.push(edge.target);
      }
      const current = inDegree.get(edge.target) ?? 0;
      inDegree.set(edge.target, current + 1);
    }

    // Kahn's BFS
    const queue: string[] = [];
    for (const [nodeId, degree] of inDegree) {
      if (degree === 0) {
        queue.push(nodeId);
      }
    }

    const ordered: WorkflowNode[] = [];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);

      const node = nodeMap.get(current);
      if (node) {
        ordered.push(node);
      }

      const neighbors = adjacency.get(current) ?? [];
      for (const neighbor of neighbors) {
        const deg = (inDegree.get(neighbor) ?? 1) - 1;
        inDegree.set(neighbor, deg);
        if (deg === 0) {
          queue.push(neighbor);
        }
      }
    }

    // Append any unvisited (disconnected or cyclic) nodes
    for (const node of nodes) {
      if (!visited.has(node.id)) {
        ordered.push(node);
      }
    }

    return ordered;
  }

  /**
   * Determine a node's position in the pipeline based on its edges.
   *
   * @param nodeId - The node ID to check
   * @param edges - All workflow edges
   * @returns 'first' if no incoming edges, 'last' if no outgoing edges, 'middle' otherwise
   */
  private static determinePosition(
    nodeId: string,
    edges: WorkflowEdge[],
  ): "first" | "middle" | "last" {
    const hasIncoming = edges.some((e) => e.target === nodeId);
    const hasOutgoing = edges.some((e) => e.source === nodeId);

    if (!hasIncoming && !hasOutgoing) return "first"; // isolated node
    if (!hasIncoming) return "first";
    if (!hasOutgoing) return "last";
    return "middle";
  }
}
