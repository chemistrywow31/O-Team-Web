import fs from "fs";
import { copyFile as fsCopyFile, stat as fsStat, mkdir as fsMkdir } from "fs/promises";
import path from "path";
import type { RunNode } from "@o-team/shared";
import { RunModel } from "../models/run.model.js";
import { TeamModel } from "../models/team.model.js";
import { chatPtyManager } from "./chat-pty-manager.js";
import { assembleCommand, expandNodeRefs } from "./command-assembler.js";
import { JsonStreamParser, isComplete } from "./json-stream-parser.js";
import { setupContext, relayOutput, verifyOutputExists } from "./context-relay.js";
import { isPromptNode as isPromptNodeSentinel } from "./prompt-node.js";
import { transitionNode } from "./node-state-machine.js";
import { emitRunState, emitPtyOutput, emitRunComplete, emitChatMessage, emitChatComplete, emitNodeActivity, emitAgentActivity, emitNodeState } from "../socket/run-events.js";
import { EventLogger } from "./event-logger.js";
import { truncateNodeLogs } from "../services/log-service.js";
import { ServiceError } from "../services/team-service.js";
import { workspaceWatcher } from "../services/workspace-watcher.js";
import { logger } from "../logger.js";

// strip-ansi is ESM-only; load dynamically and cache
let stripAnsiCache: ((text: string) => string) | null = null;

async function getStripAnsi(): Promise<(text: string) => string> {
  if (!stripAnsiCache) {
    const mod = await import("strip-ansi");
    stripAnsiCache = mod.default;
  }
  return stripAnsiCache;
}

/**
 * Orchestrates the execution of workflow runs.
 * Manages node lifecycle: PENDING -> RUNNING -> CHECKING -> COMPLETE/ERROR/PAUSED_FOR_REVIEW.
 *
 * All node execution uses ChatPtyManager with JSON stream parsing. stdout is
 * parsed line-by-line via JsonStreamParser, emitting chat:message and chat:complete
 * events via Socket.IO. PTYManager is no longer used for node execution.
 *
 * Supports multi-node sequential execution: nodes run one at a time,
 * advancing to the next on successful completion (autoProceed=true)
 * or pausing for review (autoProceed=false / non-zero exit).
 *
 * Provides human review methods: approve, rerun, cancel, followUpPrompt.
 */
export class WorkflowRunner {
  /** Timeout timers for node execution, keyed by `${runId}:${nodeId}`. */
  private timeoutTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();

  /**
   * Registry mapping toolUseId and taskId to agent metadata.
   * Used to correlate agent_spawn (assistant) events with task_started/progress events.
   * Cleared at the start of each run.
   */
  private agentRegistry: Map<string, { name: string; type: string; taskId: string }> = new Map();

  /**
   * Last `chat:complete` payload per running node, keyed by `runId:nodeId`.
   * When a node's process exits non-zero, we look up this entry to classify
   * the failure (e.g. CONTEXT_OVERFLOW) and surface a tailored error to the
   * UI. Cleared on transition out of the error path.
   */
  private lastCompleteByNode: Map<
    string,
    { isError: boolean; result: string; errorKind?: import("@o-team/shared").NodeErrorKind }
  > = new Map();

  /**
   * Start a workflow run by loading the Run document and executing the first node.
   *
   * @param runId - The run ID to start
   * @throws Error if the run is not found
   */
  async start(runId: string): Promise<void> {
    // Load Run from DB
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }

    logger.info("WorkflowRunner starting", { runId });

    // Clear agent registry + last-complete cache for fresh run
    this.agentRegistry.clear();
    this.lastCompleteByNode.clear();

    // Update Run state to RUNNING with startedAt
    const startedAt = new Date();
    await RunModel.updateOne(
      { runId },
      { $set: { state: "RUNNING", startedAt } },
    );
    emitRunState(runId, "RUNNING", { startedAt });

    // Start workspace file watcher for real-time file tree updates
    workspaceWatcher.startWatching(runId, run.workspaceRoot as string);

    // Check if this is a resumed run
    const resumedFrom = run.resumedFrom as { runId: string; startNodeIndex: number } | null;
    if (resumedFrom && resumedFrom.startNodeIndex > 0) {
      logger.info("Resuming from node", { runId, startNodeIndex: resumedFrom.startNodeIndex });
      await this.startNode(run, resumedFrom.startNodeIndex);
      return;
    }

    // Check if first node needs user input before execution
    const firstNode = run.nodes[0] as RunNode;
    const snapshot = run.workflowSnapshot as { nodes: Array<{ id: string; config: { prompt?: string; envOverrides?: Record<string, string> } }> };
    const snapshotFirst = snapshot.nodes.find((n) => n.id === firstNode.id);
    const firstPrompt = ((snapshotFirst?.config as Record<string, unknown>)?.prompt as string) || "";

    if (!firstPrompt.trim()) {
      // First node has no prompt — pause for user to provide requirements
      logger.info("First node has no prompt, pausing for user input", { runId, nodeId: firstNode.id });

      // Setup run-scoped context directory
      if (firstNode.workingDir) {
        await setupContext(firstNode.workingDir, runId);
      }

      // Transition PENDING → PAUSED_FOR_REVIEW directly
      await transitionNode(runId, firstNode.id, "PENDING", "PAUSED_FOR_REVIEW");
      await RunModel.updateOne(
        { runId },
        { $set: { state: "PAUSED", currentNodeIndex: 0 } },
      );
      emitRunState(runId, "PAUSED", {});
      return;
    }

    // Start the first node (has prompt — execute immediately)
    await this.startNode(run, 0);
  }

  /**
   * Send a follow-up prompt to a PAUSED_FOR_REVIEW node.
   * Spawns a new `claude -p` process with the given prompt.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param prompt - The follow-up prompt text
   * @throws ServiceError NODE_NOT_PAUSED if node is not in PAUSED_FOR_REVIEW state
   */
  async followUpPrompt(runId: string, nodeId: string, prompt: string): Promise<void> {
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) throw new Error(`Run not found: ${runId}`);

    const node = (run.nodes as RunNode[]).find((n) => n.id === nodeId);
    if (!node) throw new Error(`Node not found: ${nodeId}`);

    if (node.state !== "PAUSED_FOR_REVIEW") {
      throw new ServiceError(
        "NODE_NOT_PAUSED",
        `Node ${nodeId} is not in PAUSED_FOR_REVIEW state (current: ${node.state})`,
      );
    }

    // Kill any existing chat session for this node
    if (chatPtyManager.hasSession(runId, nodeId)) {
      await chatPtyManager.killChat(runId, nodeId);
    }

    // Resolve env overrides from snapshot
    const snapshotNode = (run.workflowSnapshot as { nodes: Array<{ id: string; config: { envOverrides?: Record<string, string> } }> }).nodes.find((n) => n.id === nodeId);
    const envOverrides = (snapshotNode?.config?.envOverrides ?? {}) as Record<string, string>;

    // Detect node position for suffix selection
    const nodeIndex = (run.nodes as RunNode[]).findIndex((n) => n.id === nodeId);
    const hasUpstream = nodeIndex > 0;
    const isLastNode = nodeIndex + 1 >= (run.nodes as RunNode[]).length;

    // Resolve entry skill for this node's team (team nodes only)
    const followUpEntrySkill = await this.resolveEntrySkill(node as RunNode & { teamId?: string; nodeType?: string });

    // Assemble command with follow-up prompt (lighter suffix)
    const { command, fullPrompt: followUpText } = assembleCommand(runId, false, prompt, hasUpstream, isLastNode, true, {
      entrySkill: followUpEntrySkill,
    });

    // Append follow-up prompt to prompt.md for audit trail
    if (node.workingDir) {
      const promptPath = path.join(node.workingDir, runId, "prompt.md");
      const separator = `\n---\n[Follow-up: ${new Date().toISOString()}]\n`;
      fs.appendFileSync(promptPath, separator + followUpText + "\n", "utf-8");
    }

    logger.info("Follow-up prompt", { runId, nodeId, prompt: prompt.substring(0, 100) });

    // Event logger for follow-up prompt — appends to same event log file
    const logDir = path.dirname(node.log.rawLogPath);
    const eventLog = new EventLogger(logDir, runId, nodeId);

    // Local agent registry for this follow-up session (independent from the main run registry)
    const followUpAgentRegistry = new Map<string, { name: string; type: string; taskId: string }>();

    // Spawn new claude -p process
    chatPtyManager.spawnChat({
      runId,
      nodeId,
      command,
      workspacePath: node.workingDir,
      envOverrides,
      onOutput: (data: string) => {
        emitPtyOutput(runId, nodeId, data);
      },
      onLine: (line: string) => {
        eventLog.log(line);

        const parsed = JsonStreamParser.parseLine(line, runId, nodeId);
        if (!parsed) {
          // Parse agent lifecycle events from system events
          this.handleAgentEventWithRegistry(line, runId, nodeId, followUpAgentRegistry);
          return;
        }
        if (isComplete(parsed)) {
          emitChatComplete(runId, nodeId, parsed);
          // Persist follow-up cost (accumulates via $inc)
          void this.persistNodeCost(runId, nodeId, parsed.costUsd, parsed.durationMs);
        } else if (Array.isArray(parsed)) {
          for (const msg of parsed) emitChatMessage(runId, nodeId, msg);
        } else {
          emitChatMessage(runId, nodeId, parsed);
        }

        // Emit node activity for canvas display
        if (isComplete(parsed)) {
          emitNodeActivity(runId, nodeId, null);
        } else if (Array.isArray(parsed)) {
          const last = parsed[parsed.length - 1];
          if (last.contentType === 'tool_use') {
            emitNodeActivity(runId, nodeId, last.toolName || null);
          } else {
            emitNodeActivity(runId, nodeId, null);
          }
        } else {
          if (parsed.contentType === 'tool_use') {
            emitNodeActivity(runId, nodeId, parsed.toolName || null);
          } else {
            emitNodeActivity(runId, nodeId, null);
          }
        }

        // Also parse agent events from assistant messages
        this.handleAgentEventWithRegistry(line, runId, nodeId, followUpAgentRegistry);
      },
      onExit: (_exitCode: number) => {
        eventLog.close();
        emitNodeActivity(runId, nodeId, null);
        // Follow-up process exited — node stays PAUSED_FOR_REVIEW
        // User can send another follow-up or approve
        logger.info("Follow-up prompt process exited", { runId, nodeId, exitCode: _exitCode });
      },
    });
  }

  /**
   * Approve a PAUSED_FOR_REVIEW node: transitions to COMPLETE and advances pipeline.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID to approve
   * @returns The updated Run document
   * @throws ServiceError NODE_NOT_PAUSED if node is not in PAUSED_FOR_REVIEW state
   */
  async approveNode(runId: string, nodeId: string): Promise<unknown> {
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }

    const nodeIndex = (run.nodes as RunNode[]).findIndex((n) => n.id === nodeId);
    if (nodeIndex === -1) {
      throw new Error(`Node not found: ${nodeId}`);
    }

    const node = (run.nodes as RunNode[])[nodeIndex];
    if (node.state !== "PAUSED_FOR_REVIEW") {
      throw new ServiceError(
        "NODE_NOT_PAUSED",
        `Node ${nodeId} is not in PAUSED_FOR_REVIEW state (current: ${node.state})`,
      );
    }

    // Terminate any active chat PTY session
    if (chatPtyManager.hasSession(runId, nodeId)) {
      await chatPtyManager.killChat(runId, nodeId);
    }

    // Transition PAUSED_FOR_REVIEW -> COMPLETE with approval metadata
    await transitionNode(runId, nodeId, "PAUSED_FOR_REVIEW", "COMPLETE", {
      approvedBy: "user",
      approvedAt: new Date(),
    });

    // Set Run state to RUNNING
    await RunModel.updateOne(
      { runId },
      { $set: { state: "RUNNING" } },
    );
    emitRunState(runId, "RUNNING", {});

    logger.info("Node approved", { runId, nodeId });

    // Relay context from approved node to next node
    if (nodeIndex + 1 < (run.nodes as RunNode[]).length) {
      const approvedNode = (run.nodes as RunNode[])[nodeIndex];
      const nextNode = (run.nodes as RunNode[])[nodeIndex + 1];
      if (approvedNode.workingDir && nextNode.workingDir) {
        await relayOutput(approvedNode.workingDir, nextNode.workingDir, runId);
      }
    }

    // Advance to next node or complete run
    await this.advanceToNextNode(runId, nodeIndex, (run.nodes as RunNode[]).length);

    // Reload and return updated run
    const updated = await RunModel.findOne({ runId }).exec();
    return updated;
  }

  /**
   * Skip a PAUSED_FOR_REVIEW node: transitions to SKIPPED, copies input.md
   * as pass-through to the next node, and advances the pipeline.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID to skip
   * @returns The updated Run document
   * @throws ServiceError NODE_NOT_PAUSED if node is not in PAUSED_FOR_REVIEW state
   */
  async skipNode(runId: string, nodeId: string): Promise<unknown> {
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }

    const nodeIndex = (run.nodes as RunNode[]).findIndex((n) => n.id === nodeId);
    if (nodeIndex === -1) {
      throw new Error(`Node not found: ${nodeId}`);
    }

    const node = (run.nodes as RunNode[])[nodeIndex];
    if (node.state !== "PAUSED_FOR_REVIEW") {
      throw new ServiceError(
        "NODE_NOT_PAUSED",
        `Node ${nodeId} is not in PAUSED_FOR_REVIEW state (current: ${node.state})`,
      );
    }

    // Terminate any active chat PTY session
    if (chatPtyManager.hasSession(runId, nodeId)) {
      await chatPtyManager.killChat(runId, nodeId);
    }

    // Transition PAUSED_FOR_REVIEW -> SKIPPED
    await transitionNode(runId, nodeId, "PAUSED_FOR_REVIEW", "SKIPPED");

    // Pass-through context: copy skipped node's input.md to next node's input.md
    const totalNodes = (run.nodes as RunNode[]).length;
    const isLastNode = nodeIndex + 1 >= totalNodes;

    if (!isLastNode) {
      const nextNode = (run.nodes as RunNode[])[nodeIndex + 1];
      if (node.workingDir && nextNode.workingDir) {
        const inputPath = path.join(node.workingDir, runId, "input.md");
        try {
          await fsStat(inputPath);
          // input.md exists — copy to next node
          const destDir = path.join(nextNode.workingDir, runId);
          await fsMkdir(destDir, { recursive: true });
          await fsCopyFile(inputPath, path.join(destDir, "input.md"));
          logger.info("Skip pass-through: input.md copied", { runId, from: node.id, to: nextNode.id });
        } catch {
          // input.md does not exist (first node with no upstream) — skip silently
          logger.info("Skip pass-through: no input.md to copy", { runId, nodeId });
        }
      }
    }

    // Set Run state to RUNNING
    await RunModel.updateOne(
      { runId },
      { $set: { state: "RUNNING" } },
    );
    emitRunState(runId, "RUNNING", {});

    logger.info("Node skipped", { runId, nodeId });

    if (!isLastNode) {
      // Advance to next node
      await this.advanceToNextNode(runId, nodeIndex, totalNodes);
    } else {
      // Last node: finalize run as COMPLETE
      const finishedAt = new Date();
      await RunModel.updateOne(
        { runId },
        { $set: { state: "COMPLETE", finishedAt } },
      );
      emitRunState(runId, "COMPLETE", { finishedAt });
      emitRunComplete(runId, "COMPLETE", finishedAt);
      workspaceWatcher.stopWatching(runId);
    }

    // Reload and return updated run
    const updated = await RunModel.findOne({ runId }).exec();
    return updated;
  }

  /**
   * Rerun a node: resets all downstream nodes to PENDING, truncates log files,
   * transitions node to RUNNING, and spawns a new PTY.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID to rerun
   * @returns The updated Run document
   * @throws ServiceError INVALID_NODE_STATE if node is PENDING or SKIPPED
   */
  async rerunNode(runId: string, nodeId: string): Promise<unknown> {
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }

    const nodes = run.nodes as RunNode[];
    const nodeIndex = nodes.findIndex((n) => n.id === nodeId);
    if (nodeIndex === -1) {
      throw new Error(`Node not found: ${nodeId}`);
    }

    const node = nodes[nodeIndex];
    const rerunAllowed = ["ERROR", "COMPLETE", "PAUSED_FOR_REVIEW"];
    if (!rerunAllowed.includes(node.state)) {
      throw new ServiceError(
        "INVALID_NODE_STATE",
        `Cannot rerun node ${nodeId} in state ${node.state} (allowed: ${rerunAllowed.join(", ")})`,
      );
    }

    // Terminate any active chat PTY session
    if (chatPtyManager.hasSession(runId, nodeId)) {
      await chatPtyManager.killChat(runId, nodeId);
    }

    // Reset all downstream nodes to PENDING (administrative reset, bypasses state machine)
    for (let i = nodeIndex + 1; i < nodes.length; i++) {
      const downstream = nodes[i];
      if (downstream.state !== "PENDING") {
        await RunModel.updateOne(
          { runId, "nodes.id": downstream.id },
          { $set: { "nodes.$.state": "PENDING" } },
        );
        logger.info("Downstream node reset to PENDING", { runId, nodeId: downstream.id });
      }
    }

    // Truncate log files before restart
    await truncateNodeLogs(node.log.rawLogPath, node.log.cleanLogPath);

    // Transition node to RUNNING
    const startedAt = new Date();
    await transitionNode(runId, nodeId, node.state, "RUNNING", { startedAt });

    // Set Run state to RUNNING
    await RunModel.updateOne(
      { runId },
      { $set: { state: "RUNNING" } },
    );
    emitRunState(runId, "RUNNING", {});

    logger.info("Node rerun started", { runId, nodeId });

    // Start node execution
    await this.startNode(run, nodeIndex);

    // Reload and return updated run
    const updated = await RunModel.findOne({ runId }).exec();
    return updated;
  }

  /**
   * Cancel an active run: kills the current RUNNING node via ChatPtyManager,
   * transitions all PENDING nodes to SKIPPED, sets Run to CANCELLED.
   *
   * @param runId - The run ID to cancel
   * @returns The updated Run document
   * @throws ServiceError RUN_NOT_ACTIVE if run is not RUNNING or PAUSED
   */
  async cancel(runId: string): Promise<unknown> {
    const run = await RunModel.findOne({ runId }).exec();
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }

    const runState = run.state as string;
    if (runState !== "RUNNING" && runState !== "PAUSED") {
      throw new ServiceError(
        "RUN_NOT_ACTIVE",
        `Cannot cancel run ${runId} in state ${runState} (must be RUNNING or PAUSED)`,
      );
    }

    const nodes = run.nodes as RunNode[];

    // Kill current RUNNING node and transition to ERROR
    const runningNode = nodes.find((n) => n.state === "RUNNING");
    if (runningNode) {
      // Clear timeout timer so it doesn't race with cancel
      const timerKey = `${runId}:${runningNode.id}`;
      const timer = this.timeoutTimers.get(timerKey);
      if (timer) {
        clearTimeout(timer);
        this.timeoutTimers.delete(timerKey);
      }

      await chatPtyManager.killChat(runId, runningNode.id);

      // Directly transition to ERROR so handleNodeExit finds it already handled
      try {
        await transitionNode(runId, runningNode.id, "RUNNING", "ERROR", {
          errorMessage: "Cancelled by user",
          errorKind: "GENERIC",
          finishedAt: new Date(),
        });
      } catch {
        // Already transitioned by timeout — safe to ignore
      }
    }

    // Kill any active chat PTY sessions for paused nodes
    const pausedNodes = nodes.filter((n) => n.state === "PAUSED_FOR_REVIEW");
    for (const node of pausedNodes) {
      if (chatPtyManager.hasSession(runId, node.id)) {
        await chatPtyManager.killChat(runId, node.id);
      }
    }

    // Transition all PENDING nodes to SKIPPED
    for (const node of nodes) {
      if (node.state === "PENDING") {
        await transitionNode(runId, node.id, "PENDING", "SKIPPED");
      }
    }

    // Set Run state to CANCELLED
    const finishedAt = new Date();
    await RunModel.updateOne(
      { runId },
      { $set: { state: "CANCELLED", finishedAt } },
    );
    emitRunState(runId, "CANCELLED", { finishedAt });
    emitRunComplete(runId, "CANCELLED", finishedAt);

    // Stop workspace watcher on terminal state
    workspaceWatcher.stopWatching(runId);

    logger.info("Run cancelled", { runId });

    // Reload and return updated run
    const updated = await RunModel.findOne({ runId }).exec();
    return updated;
  }

  /**
   * Start execution of a specific node in the run.
   * Uses ChatPtyManager with JSON stream parsing instead of PTYManager.
   * stdout is line-parsed via JsonStreamParser, emitting chat:message and chat:complete events.
   *
   * @param run - The Run document (with nodes and workflowSnapshot)
   * @param nodeIndex - Index of the node to start
   */
  private async startNode(
    run: { runId: string; workspaceRoot: string; nodes: RunNode[]; workflowSnapshot: { nodes: Array<{ id: string; config: { prompt?: string; envOverrides?: Record<string, string> } }> } },
    nodeIndex: number,
  ): Promise<void> {
    const node = run.nodes[nodeIndex];
    const now = new Date();

    // Atomic state transition: PENDING -> RUNNING (skip if already RUNNING from rerun)
    if (node.state === "PENDING") {
      await transitionNode(run.runId, node.id, "PENDING", "RUNNING", { startedAt: now });
    }

    // Update currentNodeIndex in DB
    await RunModel.updateOne(
      { runId: run.runId },
      { $set: { currentNodeIndex: nodeIndex } },
    );

    // Resolve prompt. Prompt nodes carry their own text on RunNode; team
    // nodes still pull it from the workflow snapshot config.
    const snapshotNode = run.workflowSnapshot.nodes.find((n) => n.id === node.id);
    const nodeTyped = node as RunNode & { nodeType?: string; model?: string; effort?: string; prompt?: string };
    // A node is "prompt-kind" if the run snapshot tagged it so OR if the
    // workflow node carried the sentinel slug (legacy / cross-path safety).
    const isPromptNode =
      nodeTyped.nodeType === "prompt" || isPromptNodeSentinel(nodeTyped as { teamId?: string; teamSlug?: string });
    let nodePrompt = isPromptNode
      ? (nodeTyped.prompt ?? "")
      : ((snapshotNode?.config as Record<string, unknown>)?.prompt as string) || "";

    // Prepend the run-scoped initialInput onto the first node only. This is
    // the ad-hoc "what do I want this run to accomplish" text the user types
    // in RunControls at Run time; it coexists with the node's saved prompt.
    if (nodeIndex === 0) {
      const initialInput = ((run as unknown as { initialInput?: string }).initialInput ?? "").trim();
      if (initialInput) {
        nodePrompt = nodePrompt ? `${initialInput}\n\n${nodePrompt}` : initialInput;
      }
    }

    // Expand {{node:<id>}} / {{node:<label>}} / {{step:N}} references against
    // prior nodes' output.md. Applies to both prompt and team nodes — the
    // context-relay layout is identical (output at <workingDir>/<runId>/output.md).
    if (nodePrompt) {
      const priorNodes = run.nodes.slice(0, nodeIndex).map((n) => ({
        id: n.id,
        workingDir: n.workingDir,
        label: n.label,
      }));
      nodePrompt = await expandNodeRefs(nodePrompt, run.runId, priorNodes);
    }

    // Assemble command from autoProceed + prompt (fallback to stored command if command is set)
    const hasUpstream = nodeIndex > 0;
    const isLastNode = nodeIndex + 1 >= run.nodes.length;
    let effectiveCommand: string;
    let fullPromptText: string | null = null;
    if (node.command) {
      effectiveCommand = node.command;
    } else {
      const entrySkill = await this.resolveEntrySkill(nodeTyped);
      const assembled = assembleCommand(
        run.runId,
        node.autoProceed,
        nodePrompt,
        hasUpstream,
        isLastNode,
        false,
        { model: nodeTyped.model, entrySkill, isPromptKind: isPromptNode },
      );
      effectiveCommand = assembled.command;
      fullPromptText = assembled.fullPrompt;
    }

    // Setup run-scoped context directory before spawning
    if (node.workingDir) {
      await setupContext(node.workingDir, run.runId);
    }

    // Write prompt.md for audit trail before spawning
    if (fullPromptText && node.workingDir) {
      const promptPath = path.join(node.workingDir, run.runId, "prompt.md");
      fs.mkdirSync(path.dirname(promptPath), { recursive: true });
      fs.writeFileSync(promptPath, fullPromptText, "utf-8");
    }

    logger.info("Starting node execution", {
      runId: run.runId,
      nodeId: node.id,
      nodeIndex,
      command: effectiveCommand,
    });

    // Resolve envOverrides from workflow snapshot
    const envOverrides: Record<string, string> = {
      ...(snapshotNode?.config.envOverrides ?? {}),
    };
    // Forward effort level via the env var the CLI reads (more reliable than a flag).
    if (nodeTyped.effort) {
      envOverrides.CLAUDE_CODE_EFFORT_LEVEL = String(nodeTyped.effort);
    }

    // Ensure log directory exists and open log streams
    const logDir = path.dirname(node.log.rawLogPath);
    fs.mkdirSync(logDir, { recursive: true });
    const rawLogStream = fs.createWriteStream(node.log.rawLogPath, { flags: "a" });
    const cleanLogStream = fs.createWriteStream(node.log.cleanLogPath, { flags: "a" });

    // Event logger — captures all raw stream-json events for analysis & future extension
    const eventLog = new EventLogger(logDir, run.runId, node.id);

    // Load strip-ansi eagerly
    const stripAnsiPromise = getStripAnsi();

    // Spawn ChatPtyManager with line-buffered JSON parsing
    chatPtyManager.spawnChat({
      runId: run.runId,
      nodeId: node.id,
      command: effectiveCommand,
      workspacePath: node.workingDir,
      envOverrides: envOverrides as Record<string, string>,
      onOutput: (data: string) => {
        // Dual-track logging: raw + clean
        rawLogStream.write(data);
        void stripAnsiPromise.then((stripAnsi) => {
          cleanLogStream.write(stripAnsi(data));
        });
        // Raw output still emitted for log catch-up compatibility
        emitPtyOutput(run.runId, node.id, data);
      },
      onLine: (line: string) => {
        // Log every raw event for future extension
        eventLog.log(line);

        const parsed = JsonStreamParser.parseLine(line, run.runId, node.id);
        if (!parsed) {
          // Still try to parse agent lifecycle events (system events are filtered by parseLine)
          this.handleAgentEvent(line, run.runId, node.id);
          return;
        }

        if (isComplete(parsed)) {
          emitChatComplete(run.runId, node.id, parsed);
          // Persist cost/duration from chat:complete to RunNode
          void this.persistNodeCost(run.runId, node.id, parsed.costUsd, parsed.durationMs);
          // Remember the last complete payload so handleNodeExit can classify
          // non-zero exits as CONTEXT_OVERFLOW / GENERIC when the CLI reported
          // the failure via `is_error: true` in the result frame.
          this.lastCompleteByNode.set(`${run.runId}:${node.id}`, {
            isError: parsed.isError,
            result: parsed.result,
            errorKind: parsed.errorKind,
          });
        } else if (Array.isArray(parsed)) {
          for (const msg of parsed) {
            emitChatMessage(run.runId, node.id, msg);
          }
        } else {
          emitChatMessage(run.runId, node.id, parsed);
        }

        // Emit node activity for canvas display
        if (isComplete(parsed)) {
          emitNodeActivity(run.runId, node.id, null);
        } else if (Array.isArray(parsed)) {
          const last = parsed[parsed.length - 1];
          if (last.contentType === 'tool_use') {
            emitNodeActivity(run.runId, node.id, last.toolName || null);
          } else {
            emitNodeActivity(run.runId, node.id, null);
          }
        } else {
          if (parsed.contentType === 'tool_use') {
            emitNodeActivity(run.runId, node.id, parsed.toolName || null);
          } else {
            emitNodeActivity(run.runId, node.id, null);
          }
        }

        // Also parse agent events from assistant messages (agent spawns visible in parseLine output)
        this.handleAgentEvent(line, run.runId, node.id);
      },
      onExit: (exitCode: number) => {
        // Close log streams and event logger
        rawLogStream.end();
        cleanLogStream.end();
        eventLog.close();
        emitNodeActivity(run.runId, node.id, null);
        void this.handleNodeExit(
          run.runId,
          node.id,
          exitCode,
          node.autoProceed,
          nodeIndex,
          run.nodes.length,
        );
      },
    });

    // Set up timeout timer if configured
    if (node.timeoutSeconds > 0) {
      const timeoutTimer = setTimeout(() => {
        logger.warn("Node execution timeout", {
          runId: run.runId,
          nodeId: node.id,
          timeoutSeconds: node.timeoutSeconds,
        });
        void (async () => {
          await chatPtyManager.killChat(run.runId, node.id);
          await transitionNode(run.runId, node.id, "RUNNING", "ERROR", {
            errorMessage: `Execution timeout (${node.timeoutSeconds}s)`,
            errorKind: "GENERIC",
          });
          await RunModel.updateOne(
            { runId: run.runId },
            { $set: { state: "PAUSED" } },
          );
          emitRunState(run.runId, "PAUSED", {});
        })();
      }, node.timeoutSeconds * 1000);

      this.timeoutTimers.set(`${run.runId}:${node.id}`, timeoutTimer);
    }
  }

  /**
   * Look up the entry-skill identifier (e.g., "boss", "levi") for a team node.
   * Returns null for prompt nodes, nodes without a teamId, or teams whose entry
   * skill could not be detected at import time.
   */
  private async resolveEntrySkill(
    node: { teamId?: string; teamSlug?: string; nodeType?: string },
  ): Promise<string | null> {
    if (node.nodeType === "prompt") return null;
    if (isPromptNodeSentinel(node)) return null;
    if (!node.teamId) return null;
    try {
      const team = await TeamModel.findById(node.teamId).select("entrySkill").lean().exec();
      const entrySkill = (team as { entrySkill?: string | null } | null)?.entrySkill;
      return entrySkill && entrySkill.trim() ? entrySkill : null;
    } catch (err) {
      logger.warn("Failed to resolve entrySkill for node", {
        teamId: node.teamId,
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  }

  /**
   * Handle a node's PTY process exit. Transitions through CHECKING intermediate
   * state before reaching final state based on exit code and autoProceed setting.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param exitCode - PTY process exit code
   * @param autoProceed - Whether the node auto-proceeds on success
   * @param nodeIndex - Index of the current node
   * @param totalNodes - Total number of nodes in the run
   */
  private async handleNodeExit(
    runId: string,
    nodeId: string,
    exitCode: number,
    autoProceed: boolean,
    nodeIndex: number,
    totalNodes: number,
  ): Promise<void> {
    const finishedAt = new Date();

    logger.info("Node exit", { runId, nodeId, exitCode, autoProceed });

    // Clear timeout timer before processing exit
    const timerKey = `${runId}:${nodeId}`;
    const timer = this.timeoutTimers.get(timerKey);
    if (timer) {
      clearTimeout(timer);
      this.timeoutTimers.delete(timerKey);
    }

    // Record exit code and finishedAt in DB
    await RunModel.updateOne(
      { runId, "nodes.id": nodeId },
      {
        $set: {
          "nodes.$.log.exitCode": exitCode,
          "nodes.$.log.finishedAt": finishedAt,
        },
      },
    );

    // Transition through CHECKING intermediate state.
    // If the node is no longer RUNNING (e.g. already transitioned to ERROR by
    // cancel or timeout), the precondition fails — this is expected, not a bug.
    try {
      await transitionNode(runId, nodeId, "RUNNING", "CHECKING");
    } catch (err) {
      // Another code path (cancel / timeout) already moved this node out of
      // RUNNING.  Nothing left for handleNodeExit to do — bail out gracefully.
      logger.info("handleNodeExit: node already transitioned, skipping", {
        runId,
        nodeId,
        exitCode,
        error: (err as Error).message,
      });
      return;
    }

    // Before treating exit 0 as success, non-last nodes must have produced
    // output.md — otherwise downstream nodes start with no input and silently
    // degrade. Fail fast with a clear error instead.
    if (exitCode === 0 && nodeIndex + 1 < totalNodes) {
      const runForCheck = await RunModel.findOne({ runId }).exec();
      const currentNodeForCheck = runForCheck
        ? (runForCheck.nodes as RunNode[])[nodeIndex]
        : null;
      if (currentNodeForCheck?.workingDir) {
        const hasOutput = await verifyOutputExists(
          currentNodeForCheck.workingDir,
          runId,
        );
        if (!hasOutput) {
          logger.error("Node exited without producing output.md", {
            runId,
            nodeId,
            workingDir: currentNodeForCheck.workingDir,
          });
          await transitionNode(runId, nodeId, "CHECKING", "ERROR", {
            errorMessage:
              "Node exited without producing output.md. Downstream nodes need this handoff file — check the node's prompt and rerun.",
            errorKind: "GENERIC",
            finishedAt,
          });
          await RunModel.updateOne({ runId }, { $set: { state: "PAUSED" } });
          emitRunState(runId, "PAUSED", { finishedAt });
          return;
        }
      }
    }

    if (exitCode === 0 && autoProceed) {
      // Success + auto-proceed: CHECKING -> COMPLETE
      await transitionNode(runId, nodeId, "CHECKING", "COMPLETE", { finishedAt });

      // Relay output.md to next node (if there is one)
      if (nodeIndex + 1 < totalNodes) {
        const freshRun = await RunModel.findOne({ runId }).exec();
        if (freshRun) {
          const currentNode = (freshRun.nodes as RunNode[])[nodeIndex];
          const nextNode = (freshRun.nodes as RunNode[])[nodeIndex + 1];
          if (currentNode.workingDir && nextNode.workingDir) {
            await relayOutput(currentNode.workingDir, nextNode.workingDir, runId);
          }
        }
      }

      // Advance to next node or finalize run
      await this.advanceToNextNode(runId, nodeIndex, totalNodes);
    } else if (exitCode === 0 && !autoProceed) {
      // All step-by-step nodes pause for review, including the last node
      await transitionNode(runId, nodeId, "CHECKING", "PAUSED_FOR_REVIEW", { finishedAt });

      // Relay output.md to next node if not last (context ready for when node eventually starts)
      const isLastNode = nodeIndex + 1 >= totalNodes;
      if (!isLastNode) {
        const freshRun = await RunModel.findOne({ runId }).exec();
        if (freshRun) {
          const currentNode = (freshRun.nodes as RunNode[])[nodeIndex];
          const nextNode = (freshRun.nodes as RunNode[])[nodeIndex + 1];
          if (currentNode.workingDir && nextNode.workingDir) {
            await relayOutput(currentNode.workingDir, nextNode.workingDir, runId);
          }
        }
      }

      // Pause the run
      await RunModel.updateOne(
        { runId },
        { $set: { state: "PAUSED" } },
      );
      emitRunState(runId, "PAUSED", { finishedAt });

      logger.info("Run paused for review", { runId, nodeId, isLastNode });
    } else {
      // Non-zero exit: CHECKING -> ERROR. Enrich with the last chat:complete
      // payload so the UI can distinguish context-overflow from generic
      // failures and surface a one-click resume.
      const cacheKey = `${runId}:${nodeId}`;
      const lastComplete = this.lastCompleteByNode.get(cacheKey);
      this.lastCompleteByNode.delete(cacheKey);

      const cliErrorText = lastComplete?.isError ? lastComplete.result.trim() : "";
      const errorKind = lastComplete?.errorKind ?? "GENERIC";
      const errorMessage = cliErrorText
        ? cliErrorText.slice(0, 500)
        : `Process exited with code ${exitCode}`;

      await transitionNode(runId, nodeId, "CHECKING", "ERROR", {
        errorMessage,
        errorKind,
        finishedAt,
      });

      // Pause the run
      await RunModel.updateOne(
        { runId },
        { $set: { state: "PAUSED" } },
      );
      emitRunState(runId, "PAUSED", { finishedAt });

      logger.error("Node execution failed", { runId, nodeId, exitCode, errorMessage });
    }
  }

  /**
   * Handle an agent event line using the class-level agentRegistry.
   * Used in startNode's onLine callback.
   */
  private handleAgentEvent(line: string, runId: string, nodeId: string): void {
    this.handleAgentEventWithRegistry(line, runId, nodeId, this.agentRegistry);
  }

  /**
   * Handle an agent event line using the provided registry.
   * Extracts agent lifecycle events and emits AgentActivity socket events.
   *
   * @param line - Raw stdout line
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param registry - The agent registry to use for name/type lookup
   */
  private handleAgentEventWithRegistry(
    line: string,
    runId: string,
    nodeId: string,
    registry: Map<string, { name: string; type: string; taskId: string }>,
  ): void {
    const agentEvent = JsonStreamParser.parseAgentEvent(line, runId, nodeId);
    if (!agentEvent) return;

    if (agentEvent.kind === "agent_spawn") {
      if (agentEvent.agentName) {
        // Assistant tool_use Agent entry — store by toolUseId
        registry.set(agentEvent.toolUseId || "", {
          name: agentEvent.agentName,
          type: agentEvent.agentType || "general-purpose",
          taskId: agentEvent.taskId,
        });
        // Also map by taskId if we already have it
        if (agentEvent.taskId) {
          registry.set(agentEvent.taskId, {
            name: agentEvent.agentName,
            type: agentEvent.agentType || "general-purpose",
            taskId: agentEvent.taskId,
          });
        }
      } else if (agentEvent.toolUseId) {
        // task_started event — link taskId to agent info via toolUseId
        const spawned = registry.get(agentEvent.toolUseId);
        if (spawned) {
          registry.set(agentEvent.taskId, { ...spawned, taskId: agentEvent.taskId });
        }
      }
    }

    if (agentEvent.kind === "agent_progress") {
      const info =
        registry.get(agentEvent.taskId) ||
        registry.get(agentEvent.toolUseId || "");
      emitAgentActivity(runId, nodeId, {
        runId,
        nodeId,
        taskId: agentEvent.taskId,
        agentName: info?.name || agentEvent.description || "Agent",
        description: agentEvent.description || "",
        agentType: info?.type || "general-purpose",
        status: "running",
        lastTool: agentEvent.lastTool,
        tokenCount: agentEvent.tokenCount,
      });
    }

    if (agentEvent.kind === "agent_complete") {
      const info = registry.get(agentEvent.taskId);
      emitAgentActivity(runId, nodeId, {
        runId,
        nodeId,
        taskId: agentEvent.taskId,
        agentName: info?.name || "Agent",
        description: agentEvent.description || "",
        agentType: info?.type || "general-purpose",
        status: "completed",
      });
      registry.delete(agentEvent.taskId);
    }
  }

  /**
   * Persist cost and duration from a chat:complete event onto the RunNode.
   * Uses $inc for costUsd (accumulates across follow-ups) and $set for durationMs
   * (total elapsed, not accumulated).
   *
   * After persisting, emits a run:node:state event with the accumulated cost
   * so the client can update in real-time.
   *
   * @param runId - The run ID
   * @param nodeId - The node ID
   * @param costUsd - Cost in USD from this chat:complete event
   * @param durationMs - Duration in milliseconds from this chat:complete event
   */
  private async persistNodeCost(
    runId: string,
    nodeId: string,
    costUsd: number,
    durationMs: number,
  ): Promise<void> {
    const updated = await RunModel.findOneAndUpdate(
      { runId, "nodes.id": nodeId },
      {
        $inc: { "nodes.$.costUsd": costUsd },
        $set: { "nodes.$.durationMs": durationMs },
      },
      { new: true },
    ).exec();

    // Find the updated node to get accumulated cost
    const updatedNode = (updated?.nodes as Array<{ id: string; costUsd: number; durationMs: number; state: string }> | undefined)?.find(n => n.id === nodeId);
    if (updatedNode) {
      // Emit cost update as part of run:node:state (same event, data-only update)
      emitNodeState(runId, nodeId, updatedNode.state as import("@o-team/shared").NodeState, {
        costUsd: updatedNode.costUsd,
        durationMs: updatedNode.durationMs,
      });
    }

    logger.info("Node cost updated", { runId, nodeId, costUsd, durationMs, accumulated: updatedNode?.costUsd });
  }

  /**
   * Advance to the next node in the pipeline after a successful completion.
   * If no more nodes remain, finalize the run as COMPLETE.
   *
   * @param runId - The run ID
   * @param currentIndex - Index of the node that just completed
   * @param totalNodes - Total number of nodes
   */
  private async advanceToNextNode(
    runId: string,
    currentIndex: number,
    totalNodes: number,
  ): Promise<void> {
    const nextIndex = currentIndex + 1;

    if (nextIndex < totalNodes) {
      // More nodes to execute: reload run from DB and start next
      const run = await RunModel.findOne({ runId }).exec();
      if (!run) {
        logger.error("Run not found during advance", { runId });
        return;
      }
      await this.startNode(run, nextIndex);
    } else {
      // All nodes complete: finalize run
      const finishedAt = new Date();
      await RunModel.updateOne(
        { runId },
        { $set: { state: "COMPLETE", finishedAt } },
      );
      emitRunState(runId, "COMPLETE", { finishedAt });
      emitRunComplete(runId, "COMPLETE", finishedAt);

      // Stop workspace watcher on terminal state
      workspaceWatcher.stopWatching(runId);

      logger.info("Run completed", { runId });
    }
  }
}

/** Singleton WorkflowRunner instance. */
export const workflowRunner = new WorkflowRunner();
