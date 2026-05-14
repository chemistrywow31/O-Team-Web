import path from "path";
import { mkdir, stat, copyFile as fsCopyFile } from "fs/promises";
import { nanoid } from "nanoid";
import type { Run, RunNode, WorkflowNode, WorkflowEdge } from "@o-team/shared";
import { RunModel } from "../models/run.model.js";
import { WorkflowModel } from "../models/workflow.model.js";
import { TeamModel } from "../models/team.model.js";
import { ChainModel } from "../models/chain.model.js";
import { setupContext, relayOutput } from "../runner/context-relay.js";
import { isPromptNode } from "../runner/prompt-node.js";
import { ServiceError } from "./team-service.js";
import { config } from "../config.js";
import { logger } from "../logger.js";

/**
 * Topologically sort workflow nodes using edges (BFS / Kahn's algorithm).
 * Returns nodes ordered from root (no incoming edges) to leaf.
 * For single-node workflows, returns the single node.
 *
 * @param nodes - Array of workflow nodes
 * @param edges - Array of workflow edges defining execution order
 * @returns Topologically sorted array of workflow nodes
 */
function topologicalSort(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowNode[] {
  if (nodes.length <= 1) {
    return [...nodes];
  }

  const nodeMap = new Map<string, WorkflowNode>();
  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  // Build adjacency list and in-degree map
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const node of nodes) {
    adjacency.set(node.id, []);
    inDegree.set(node.id, 0);
  }

  for (const edge of edges) {
    const neighbors = adjacency.get(edge.source);
    if (neighbors) {
      neighbors.push(edge.target);
    }
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  // BFS from nodes with in-degree 0
  const queue: string[] = [];
  for (const [nodeId, degree] of inDegree) {
    if (degree === 0) {
      queue.push(nodeId);
    }
  }

  const sorted: WorkflowNode[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = nodeMap.get(current);
    if (node) {
      sorted.push(node);
    }

    const neighbors = adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      const newDegree = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) {
        queue.push(neighbor);
      }
    }
  }

  // If some nodes were not reached (e.g., disconnected), append them
  if (sorted.length < nodes.length) {
    for (const node of nodes) {
      if (!sorted.find((s) => s.id === node.id)) {
        sorted.push(node);
      }
    }
  }

  return sorted;
}

/**
 * Service class encapsulating all Run operations.
 * All methods are static since no instance state is needed.
 */
export class RunService {
  /**
   * Generate a unique run ID in YYYY-MM-DD-NNN format.
   * Queries the database for today's maximum run ID and increments.
   *
   * @returns Generated run ID string (e.g., "2026-03-23-001")
   */
  static async generateRunId(): Promise<string> {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(now.getUTCDate()).padStart(2, "0");
    const datePrefix = `${yyyy}-${mm}-${dd}`;

    // Find the highest runId for today
    const latestRuns = await RunModel.find({
      runId: { $regex: `^${datePrefix}-` },
    })
      .sort({ runId: -1 })
      .limit(1)
      .lean()
      .exec();

    let nextSeq = 1;
    if (latestRuns.length > 0) {
      const lastRunId = latestRuns[0].runId;
      const seqPart = lastRunId.split("-").pop();
      if (seqPart) {
        nextSeq = parseInt(seqPart, 10) + 1;
      }
    }

    return `${datePrefix}-${String(nextSeq).padStart(3, "0")}`;
  }

  /**
   * Create a new Run for a workflow.
   *
   * Validates the workflow exists, auto-cancels any stale active runs,
   * snapshots the workflow, topologically sorts nodes, creates workspace
   * directory, and saves the Run document.
   *
   * @param workflowId - MongoDB ObjectId string of the workflow
   * @param mode - Execution mode: "full-auto" or "step-by-step"
   * @returns The created Run document as a plain object
   * @throws ServiceError WORKFLOW_NOT_FOUND if workflow does not exist
   */
  static async createRun(
    workflowId: string,
    mode: "full-auto" | "step-by-step",
    taskName?: string,
    resumeFromRunId?: string,
    startNodeIndex?: number,
    initialInput?: string,
  ): Promise<Run> {
    // 1. Load workflow
    const workflow = await WorkflowModel.findById(workflowId).lean().exec();
    if (!workflow) {
      throw new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 400);
    }

    // 2. Allow multiple concurrent runs — no active run check
    // Users can manage stale runs via Run History page

    // 3. Generate runId
    const runId = await RunService.generateRunId();

    // 3b. Resolve taskName (auto-generate if empty)
    const resolvedTaskName = taskName?.trim() || `task-${nanoid(6)}`;

    // 3c. Resume validation: load and validate source run if resuming
    let sourceRun: Run | null = null;
    const isResume = resumeFromRunId != null && startNodeIndex != null && startNodeIndex > 0;

    if (resumeFromRunId != null && startNodeIndex != null) {
      if (startNodeIndex > 0) {
        sourceRun = await RunModel.findOne({ runId: resumeFromRunId }).lean().exec() as unknown as Run | null;
        if (!sourceRun) {
          throw new ServiceError("SOURCE_RUN_NOT_FOUND", "Source run not found", 404);
        }
      }
      // startNodeIndex === 0 is equivalent to fresh run, skip resume logic
    }

    // 4. Build workflow snapshot
    const workflowSnapshot = {
      name: workflow.name,
      description: workflow.description,
      isTemplate: workflow.isTemplate,
      nodes: workflow.nodes,
      edges: workflow.edges,
    };

    // 5. Topological sort
    const sortedNodes = topologicalSort(
      workflow.nodes as WorkflowNode[],
      workflow.edges as WorkflowEdge[],
    );

    // 5b. Validate resume parameters against sorted nodes
    if (isResume && startNodeIndex != null) {
      if (startNodeIndex < 0 || startNodeIndex >= sortedNodes.length) {
        throw new ServiceError("INVALID_START_NODE", "startNodeIndex out of range", 400);
      }

      // Validate all prior nodes in source run are COMPLETE with output.md
      const sourceNodes = sourceRun!.nodes as RunNode[];
      const missingNodeLabels: string[] = [];
      for (let i = 0; i < startNodeIndex; i++) {
        const sourceNode = sourceNodes[i];
        if (!sourceNode || sourceNode.state !== "COMPLETE") {
          missingNodeLabels.push(sourceNode?.label || `node-${i}`);
          continue;
        }
        const outputPath = path.join(sourceNode.workingDir, resumeFromRunId!, "output.md");
        try {
          await stat(outputPath);
        } catch {
          missingNodeLabels.push(sourceNode.label);
        }
      }
      if (missingNodeLabels.length > 0) {
        throw new ServiceError(
          "INCOMPLETE_SOURCE_NODES",
          "Source run nodes missing output: " + missingNodeLabels.join(", "),
          400,
        );
      }
    }

    // 5c. Batch-fetch team fsPath for workingDir resolution (team nodes only).
    // Prompt nodes have no team backing — skip their sentinel id to avoid a
    // spurious "not found" lookup.
    const uniqueTeamIds = [
      ...new Set(sortedNodes.filter((n) => !isPromptNode(n)).map((n) => n.teamId)),
    ];
    const teams =
      uniqueTeamIds.length > 0
        ? await TeamModel.find({ _id: { $in: uniqueTeamIds } }).lean().exec()
        : [];
    const teamFsPathMap = new Map<string, string>();
    for (const team of teams) {
      teamFsPathMap.set(String(team._id), team.fsPath);
    }

    // Pre-resolve the workspaceRoot so prompt nodes can place their run-scoped
    // working dirs under it. `workspaceRoot` is only mkdir'd later; resolving
    // the path here is safe and idempotent.
    const workspaceRootPlanned = path.resolve(config.dataRoot, "runs", runId, "workspace");

    // 6. Build RunNode array — branch on prompt-vs-team node kind.
    const runNodes: Omit<RunNode, never>[] = sortedNodes.map((node) => {
      const prompt = isPromptNode(node);
      const logPaths = {
        rawLogPath: path.join(config.dataRoot, "runs", runId, `${node.id}.raw.log`),
        cleanLogPath: path.join(config.dataRoot, "runs", runId, `${node.id}.clean.log`),
        exitCode: null,
        startedAt: null,
        finishedAt: null,
      };

      if (prompt) {
        // Prompt node: no team lookup, workingDir under the run's workspaceRoot,
        // prompt text carried on the RunNode so the runner doesn't need to
        // re-derive it from the workflow snapshot.
        const workingDir = path.join(workspaceRootPlanned, node.id);
        return {
          id: node.id,
          nodeType: "prompt" as const,
          label: node.label,
          state: "PENDING" as const,
          autoProceed:
            mode === "full-auto" ? true : node.config.autoProceed && mode !== "step-by-step",
          command: node.config.command,
          workingDir,
          timeoutSeconds: node.config.timeoutSeconds,
          log: logPaths,
          costUsd: 0,
          durationMs: 0,
          model: node.config.model,
          effort: node.config.effort,
          prompt: node.config.prompt ?? "",
        } as unknown as RunNode;
      }

      // Team node (existing path, unchanged behaviour)
      return {
        id: node.id,
        nodeType: "team" as const,
        teamId: node.teamId,
        teamSlug: node.teamSlug,
        label: node.label,
        state: "PENDING" as const,
        autoProceed:
          mode === "full-auto" ? true : node.config.autoProceed && mode !== "step-by-step",
        command: node.config.command,
        workingDir: teamFsPathMap.get(node.teamId) || node.config.workingDir,
        timeoutSeconds: node.config.timeoutSeconds,
        log: logPaths,
        costUsd: 0,
        durationMs: 0,
      } as unknown as RunNode;
    });

    // Override autoProceed based on mode
    if (mode === "full-auto") {
      for (const node of runNodes) {
        node.autoProceed = true;
      }
    } else if (mode === "step-by-step") {
      for (const node of runNodes) {
        node.autoProceed = false;
      }
    }

    // 7. Workspace and run directories
    const workspaceRoot = workspaceRootPlanned;
    await mkdir(workspaceRoot, { recursive: true });

    // Pre-create each prompt node's per-node working dir so the runner can
    // drop input.md / output.md without racing on mkdir. Team nodes already
    // have a real fsPath on disk from their team folder.
    for (const rn of runNodes) {
      if ((rn as { nodeType?: string }).nodeType === "prompt" && rn.workingDir) {
        await mkdir(rn.workingDir, { recursive: true });
      }
    }

    logger.info("Created run workspace", { runId, workspaceRoot });

    // 8. Save Run document
    const run = await RunModel.create({
      runId,
      workflowId,
      taskName: resolvedTaskName,
      initialInput: initialInput?.trim() || "",
      workflowSnapshot,
      state: "RUNNING",
      workspaceRoot,
      nodes: runNodes,
      currentNodeIndex: 0,
      startedAt: new Date(),
      finishedAt: null,
    });

    // 9. Resume execution: copy artifacts from source run and mark prior nodes COMPLETE
    if (isResume && startNodeIndex != null && startNodeIndex > 0 && sourceRun) {
      const sourceNodes = sourceRun.nodes as RunNode[];

      for (let i = 0; i < startNodeIndex; i++) {
        const sourceNode = sourceNodes[i];
        const targetNode = runNodes[i];

        // Setup run-scoped context directory
        await setupContext(targetNode.workingDir, runId);

        // Copy output.md from source run
        const srcOutputPath = path.join(sourceNode.workingDir, resumeFromRunId!, "output.md");
        const destOutputPath = path.join(targetNode.workingDir, runId, "output.md");
        await fsCopyFile(srcOutputPath, destOutputPath);

        // Mark node as COMPLETE with timestamps from source
        await RunModel.updateOne(
          { runId, "nodes.id": targetNode.id },
          {
            $set: {
              "nodes.$.state": "COMPLETE",
              "nodes.$.log.startedAt": sourceNode.log.startedAt,
              "nodes.$.log.finishedAt": sourceNode.log.finishedAt,
            },
          },
        );
      }

      // Relay context from node N-1 to node N
      const prevNode = runNodes[startNodeIndex - 1];
      const startNode = runNodes[startNodeIndex];
      if (prevNode.workingDir && startNode.workingDir) {
        await relayOutput(prevNode.workingDir, startNode.workingDir, runId);
      }

      // Update currentNodeIndex and store resumedFrom metadata
      await RunModel.updateOne(
        { runId },
        {
          $set: {
            currentNodeIndex: startNodeIndex,
            resumedFrom: { runId: resumeFromRunId, startNodeIndex },
          },
        },
      );

      logger.info("Resume from node completed", { runId, resumeFromRunId, startNodeIndex });

      // Re-fetch from DB to get accurate state after modifications
      const freshRun = await RunModel.findOne({ runId }).lean().exec();
      return freshRun as unknown as Run;
    }

    return run.toObject() as unknown as Run;
  }

  /**
   * Create a new Run from a PromptChain. Each chain step becomes a prompt-only
   * RunNode; there is no team folder — instead each node's workingDir is a
   * run-scoped subfolder under the run's workspaceRoot. This keeps the
   * context-relay layout identical to team runs (`<workingDir>/<runId>/...`).
   *
   * @param chainId - MongoDB ObjectId string of the PromptChain
   * @param mode - "full-auto" (run all nodes without pause) or "step-by-step"
   * @param taskName - optional human-readable run label
   */
  static async createRunFromChain(
    chainId: string,
    mode: "full-auto" | "step-by-step",
    taskName?: string,
  ): Promise<Run> {
    const chain = await ChainModel.findById(chainId).lean().exec();
    if (!chain) {
      throw new ServiceError("CHAIN_NOT_FOUND", "Chain not found", 404);
    }
    const steps = ((chain as unknown as { steps?: Array<Record<string, unknown>> }).steps) ?? [];
    if (steps.length === 0) {
      throw new ServiceError("CHAIN_EMPTY", "Chain has no steps", 400);
    }

    const runId = await RunService.generateRunId();
    const resolvedTaskName = taskName?.trim() || `chain-${chain.slug}-${nanoid(4)}`;

    const workspaceRoot = path.resolve(config.dataRoot, "runs", runId, "workspace");
    await mkdir(workspaceRoot, { recursive: true });

    // Build a synthetic workflow snapshot so the existing UI (RunDetailPanel etc.)
    // renders chain runs without special-casing. Each step → one prompt node,
    // with linear edges step[i] → step[i+1].
    const snapshotNodes: WorkflowNode[] = steps.map((s, i) => ({
      id: String(s.id),
      teamId: "",
      teamSlug: "",
      label: String(s.title || s.id || `Step ${i + 1}`),
      position: { x: i * 240, y: 0 },
      config: {
        command: "",
        workingDir: "",
        readPaths: [],
        writePaths: [],
        autoProceed: mode === "full-auto",
        timeoutSeconds: config.nodeDefaultTimeoutSec,
        envOverrides: {},
        prompt: String(s.prompt ?? ""),
        model: typeof s.model === "string" ? s.model : undefined,
        effort: (typeof s.effort === "string" ? s.effort : undefined) as WorkflowNode["config"]["effort"],
      },
    }));
    const snapshotEdges: WorkflowEdge[] = steps.slice(1).map((s, i) => ({
      id: `e-${i}`,
      source: String(steps[i].id),
      target: String(s.id),
    }));

    const workflowSnapshot = {
      name: chain.name,
      description: `Prompt chain: ${chain.slug}`,
      isTemplate: false,
      nodes: snapshotNodes,
      edges: snapshotEdges,
    };

    // Build RunNode array. Each prompt node's workingDir is a run-scoped
    // subfolder keyed on the step id, matching the context-relay convention
    // of `<workingDir>/<runId>/{input,output}.md`.
    const runNodes = steps.map((s, i) => {
      const stepId = String(s.id);
      const stepWorkingDir = path.join(workspaceRoot, stepId);
      return {
        id: stepId,
        nodeType: "prompt" as const,
        label: String(s.title || stepId || `Step ${i + 1}`),
        state: "PENDING" as const,
        autoProceed: mode === "full-auto",
        command: "",
        workingDir: stepWorkingDir,
        timeoutSeconds: config.nodeDefaultTimeoutSec,
        log: {
          rawLogPath: path.join(config.dataRoot, "runs", runId, `${stepId}.raw.log`),
          cleanLogPath: path.join(config.dataRoot, "runs", runId, `${stepId}.clean.log`),
          exitCode: null,
          startedAt: null,
          finishedAt: null,
        },
        costUsd: 0,
        durationMs: 0,
        model: typeof s.model === "string" ? s.model : undefined,
        effort: typeof s.effort === "string" ? s.effort : undefined,
        prompt: String(s.prompt ?? ""),
      } as unknown as RunNode;
    });

    // Pre-create per-step working directories so the runner can drop
    // input.md/output.md in without racing on mkdir.
    for (const n of runNodes) {
      await mkdir(n.workingDir, { recursive: true });
    }

    logger.info("Created chain run workspace", {
      runId,
      chainId,
      workspaceRoot,
      stepCount: runNodes.length,
    });

    const run = await RunModel.create({
      runId,
      chainId,
      sourceType: "chain",
      taskName: resolvedTaskName,
      workflowSnapshot,
      state: "RUNNING",
      workspaceRoot,
      nodes: runNodes,
      currentNodeIndex: 0,
      startedAt: new Date(),
      finishedAt: null,
    });

    return run.toObject() as unknown as Run;
  }

  /**
   * Query runs with optional filtering and pagination.
   *
   * @param params - Filter and pagination parameters
   * @param params.workflowId - Filter by workflow ID
   * @param params.state - Filter by run state
   * @param params.limit - Max results (default 20)
   * @param params.offset - Skip count (default 0)
   * @returns Object with runs array and total count
   */
  static async queryRuns(params: {
    workflowId?: string;
    state?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ runs: Run[]; total: number }> {
    const filter: Record<string, unknown> = {};
    if (params.workflowId) filter.workflowId = params.workflowId;
    if (params.state) filter.state = params.state;

    const limit = params.limit ?? 20;
    const offset = params.offset ?? 0;

    const [runs, total] = await Promise.all([
      RunModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean()
        .exec(),
      RunModel.countDocuments(filter).exec(),
    ]);

    return { runs: runs as unknown as Run[], total };
  }

  /**
   * Get a Run by its runId.
   *
   * @param runId - The run ID string (e.g., "2026-03-23-001")
   * @returns The Run document or null if not found
   */
  static async getRunById(runId: string): Promise<Run | null> {
    const run = await RunModel.findOne({ runId }).lean().exec();
    return run as Run | null;
  }

  /**
   * Delete a run and its workspace directory.
   *
   * Active runs (RUNNING, PAUSED) are auto-cancelled first — this kills any
   * live PTY sessions and transitions the run to CANCELLED before deletion.
   *
   * @param runId - The run ID string
   * @throws ServiceError RUN_NOT_FOUND if run does not exist
   */
  static async deleteRun(runId: string): Promise<void> {
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) {
      throw new ServiceError("RUN_NOT_FOUND", "Run not found", 404);
    }

    const runState = run.state as string;
    if (runState === "RUNNING" || runState === "PAUSED") {
      const { workflowRunner } = await import("../runner/workflow-runner.js");
      try {
        await workflowRunner.cancel(runId);
      } catch (err) {
        logger.warn("Auto-cancel before delete failed; proceeding with delete", {
          runId,
          err: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // Delete MongoDB document
    await RunModel.deleteOne({ runId });

    // Remove workspace directory
    const workspaceRoot = run.workspaceRoot as string;
    if (workspaceRoot) {
      const { rm } = await import("fs/promises");
      await rm(workspaceRoot, { recursive: true, force: true });
    }

    logger.info("Deleted run and workspace", { runId, workspaceRoot: run.workspaceRoot });
  }
}
