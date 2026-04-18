# Phase 14: Pipeline Auto-Config - Research

**Researched:** 2026-03-24
**Domain:** WorkflowRunner command assembly, filesystem context relay, NodeConfigPanel UI restructuring
**Confidence:** HIGH

## Summary

This phase transforms O-Team's pipeline node configuration from manual CLI command entry to a prompt-centric model where users only need to specify what they want a team to do. The system assembles CLI commands at runtime based on the prompt and autoProceed setting, and automatically relays context between pipeline nodes via an output.md->input.md file copy mechanism.

The implementation touches three clear layers: (1) shared types (adding `prompt` to NodeConfig, `taskName` to Run), (2) backend runner logic (new command-assembler and context-relay modules integrated into WorkflowRunner's startNode/handleNodeExit/finalization lifecycle), and (3) frontend UI (NodeConfigPanel restructuring with Advanced toggle, task name input in RunControls). All existing infrastructure is well-established from Phases 4-8, so the work is primarily additive modification of existing patterns rather than greenfield construction.

**Primary recommendation:** Create two new server modules (`command-assembler.ts` and `context-relay.ts`) as pure functions, then integrate them into the existing WorkflowRunner at three hook points: `startNode` (assemble command + setup context), `handleNodeExit` (relay output.md), and finalization/cancel (cleanup context files). Frontend changes are straightforward field additions to existing components.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- WorkflowRunner assembles CLI command at `startNode` time, NOT stored in workflow
- `autoProceed=true` -> `claude -p "{prompt}\n\n{suffix}"` where suffix instructs reading input.md and writing output.md
- `autoProceed=false` -> `claude` (interactive mode), prompt written to `context/task-prompt.md`
- Standard suffix appended: instructions to read `context/input.md` and write to `output.md`
- After node exit code 0, orchestrator checks for `output.md` in node's working directory
- If exists, copies to next node's `{workingDir}/context/input.md`
- If not exists, next node starts without upstream context (graceful skip)
- Last node: no relay. Failed node: no relay (pipeline pauses)
- `context/` directory created before spawning each node
- Interactive nodes get `context/task-prompt.md` with user's prompt text
- On terminal state (COMPLETE, CANCELLED, ERROR), clean `context/` and `output.md` from all team directories
- Cleanup failure is non-fatal (logged but doesn't block completion)
- Each node's workingDir = team's `fsPath` (symlinked/extracted directory)
- `NodeConfig` gains `prompt` field (string, default empty)
- `Run` gains `taskName` field
- `command` field remains but is auto-generated at runtime
- Prompt textarea as primary field (large, at top)
- AutoProceed toggle + Timeout + Env vars visible by default
- "Advanced" toggle reveals: command, workingDir, readPaths, writePaths
- Task name text input in RunControls between mode toggle and run button
- If empty, auto-generate as `task-{nanoid(6)}`
- Stored on Run document

### Claude's Discretion
- How to handle command-assembler module structure (new file vs inline)
- How to handle context-relay module structure (new file vs inline)
- Error handling details for file copy operations
- Test organization and mock patterns

### Deferred Ideas (OUT OF SCOPE)
- Supporting CLI tools other than Claude Code (future work)
- Multi-file context transfer between nodes
- LLM-powered context summarization
- Task name used for `{yyyymmdd}/{taskName}/` directory structure (future organizational use)
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| prompt-config: Prompt field on NodeConfig | Add `prompt` string field to NodeConfig interface | Shared types modification + workflowStore DEFAULT_NODE_CONFIG update |
| prompt-config: Auto-generated command at runtime | WorkflowRunner assembles CLI command at startNode based on prompt+autoProceed | New command-assembler module, WorkflowRunner.startNode modification |
| prompt-config: Simplified NodeConfigPanel | Prompt textarea primary, Advanced toggle for power-user fields | NodeConfigPanel.tsx restructure with CSS changes |
| prompt-config: Auto-populated defaults on node creation | Empty prompt, autoProceed=true, workingDir from team fsPath | workflowStore.addNode modification |
| prompt-config: Task name on run creation | Optional taskName on Run, auto-generate if empty | Run type, RunModel schema, RunService.createRun, runs.router updates |
| prompt-config: Task name UI in run controls | Text input field in RunControls component | RunControls.tsx addition + runStore/runs-api updates |
| prompt-config: Prompt suffix injection | System appends standard instructions about reading input.md and writing output.md | Part of command-assembler module |
| context-relay: Context relay after node completion | Copy output.md to next node's context/input.md after exit 0 | New context-relay module, WorkflowRunner.handleNodeExit modification |
| context-relay: Context directory setup | Create context/ dir in node's workingDir before spawning | Part of context-relay module, called from WorkflowRunner.startNode |
| context-relay: Task prompt file for interactive nodes | Write prompt to context/task-prompt.md for autoProceed=false nodes | Part of context-relay module |
| context-relay: Context cleanup | Remove context/ and output.md from all team dirs on terminal state | New cleanup in WorkflowRunner finalization + cancel |
| context-relay: Cleanup failure is non-fatal | Log but don't block run completion | Try-catch pattern in cleanup function |
</phase_requirements>

## Standard Stack

### Core (already installed, no new dependencies)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js fs/promises | 22 LTS | File operations for context relay (mkdir, cp, rm, writeFile, readFile, stat) | Built-in, no external dependency needed |
| path | 22 LTS | Path resolution for team directories | Built-in |
| nanoid | 5.1.7 | Generate task-{nanoid(6)} IDs | Already in client package.json |

### New Dependency Required

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| nanoid | ^5.1.7 | Server-side task name generation | Must add to `packages/server/package.json` |

**Important:** nanoid is currently only in `packages/client/package.json`. The server needs it for `task-{nanoid(6)}` auto-generation in `RunService.createRun()`. Add `"nanoid": "^5.1.7"` to server dependencies.

**Alternative:** Use `crypto.randomBytes(4).toString('hex')` from Node.js built-in to avoid adding a dependency. However, nanoid produces URL-safe, shorter IDs and matches the existing client-side pattern. Recommendation: add nanoid to server for consistency.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| nanoid for taskName | crypto.randomBytes | No new dep, but less ergonomic (hex string vs alphanumeric), inconsistent with client pattern |
| Separate command-assembler.ts | Inline in WorkflowRunner | Inline is simpler but harder to unit test in isolation |
| fs.cp (Node 22) for context relay | manual readFile+writeFile | fs.cp is simpler for single file copy; both work for this use case |

**Installation:**
```bash
cd packages/server && npm install nanoid@^5.1.7
```

## Architecture Patterns

### New Module Structure

```
packages/server/src/runner/
├── workflow-runner.ts        # Modified: startNode, handleNodeExit, cancel, finalization
├── command-assembler.ts      # NEW: assembleCommand() pure function
├── context-relay.ts          # NEW: setupContext(), relayOutput(), cleanupContext()
├── pty-manager.ts            # Unchanged
├── chat-pty-manager.ts       # Unchanged
└── node-state-machine.ts     # Unchanged
```

### Pattern 1: Command Assembler (Pure Function Module)

**What:** A pure function module that converts (prompt, autoProceed) into a CLI command string.
**When to use:** Called from WorkflowRunner.startNode() before PTY spawn.

```typescript
// packages/server/src/runner/command-assembler.ts

const PROMPT_SUFFIX = `

## Context
Read \`context/input.md\` if it exists \u2014 it contains output from the previous team in the pipeline.

## Output
Write your conclusions and deliverables to \`output.md\` in the current directory.`;

/**
 * Assemble CLI command based on prompt and autoProceed setting.
 *
 * @param prompt - User's prompt text
 * @param autoProceed - Whether node auto-proceeds (determines interactive vs -p mode)
 * @returns The assembled command string
 */
export function assembleCommand(prompt: string, autoProceed: boolean): string {
  if (!prompt.trim()) {
    // No prompt: use stored command as fallback (backward compat)
    return "";
  }

  if (autoProceed) {
    // Non-interactive: claude -p "prompt + suffix"
    const fullPrompt = prompt + PROMPT_SUFFIX;
    // Escape double quotes in prompt for shell safety
    const escaped = fullPrompt.replace(/"/g, '\\"');
    return `claude -p "${escaped}"`;
  }

  // Interactive: plain claude (prompt goes to context/task-prompt.md)
  return "claude";
}
```

**Key design decisions:**
- Empty prompt falls through to empty string (backward compatibility: if user has manually set command in Advanced, runner should use stored command as fallback)
- The command-assembler is a pure function with no side effects, making it trivially testable
- Shell escaping of double quotes is critical for prompts containing quotes

### Pattern 2: Context Relay (Async IO Module)

**What:** Three functions handling context directory lifecycle: setup before spawn, relay between nodes, cleanup on completion.
**When to use:** setupContext in startNode, relayOutput in handleNodeExit, cleanupContext in finalization.

```typescript
// packages/server/src/runner/context-relay.ts
import { mkdir, writeFile, copyFile, rm, stat } from "fs/promises";
import path from "path";
import { logger } from "../logger.js";

/**
 * Set up context directory for a node before execution.
 * Creates context/ dir and writes task-prompt.md for interactive nodes.
 *
 * @param workingDir - Node's working directory (team fsPath)
 * @param prompt - User's prompt text
 * @param autoProceed - Whether node auto-proceeds
 */
export async function setupContext(
  workingDir: string,
  prompt: string,
  autoProceed: boolean,
): Promise<void> {
  const contextDir = path.join(workingDir, "context");
  await mkdir(contextDir, { recursive: true });

  // For interactive nodes, write prompt to task-prompt.md
  if (!autoProceed && prompt.trim()) {
    await writeFile(
      path.join(contextDir, "task-prompt.md"),
      prompt,
      "utf-8",
    );
  }
}

/**
 * Relay output.md from completed node to next node's context/input.md.
 * Gracefully skips if output.md doesn't exist.
 *
 * @param fromWorkingDir - Completed node's working directory
 * @param toWorkingDir - Next node's working directory
 * @returns true if relay occurred, false if skipped
 */
export async function relayOutput(
  fromWorkingDir: string,
  toWorkingDir: string,
): Promise<boolean> {
  const outputPath = path.join(fromWorkingDir, "output.md");

  try {
    await stat(outputPath);
  } catch {
    // output.md doesn't exist - graceful skip
    logger.info("No output.md found, skipping context relay", { fromWorkingDir });
    return false;
  }

  const targetDir = path.join(toWorkingDir, "context");
  await mkdir(targetDir, { recursive: true });
  await copyFile(outputPath, path.join(targetDir, "input.md"));
  logger.info("Context relayed", { from: fromWorkingDir, to: toWorkingDir });
  return true;
}

/**
 * Clean up context/ and output.md from all team directories.
 * Failures are non-fatal (logged but not thrown).
 *
 * @param workingDirs - Array of working directories to clean
 */
export async function cleanupContext(workingDirs: string[]): Promise<void> {
  for (const dir of workingDirs) {
    try {
      await rm(path.join(dir, "context"), { recursive: true, force: true });
      await rm(path.join(dir, "output.md"), { force: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn("Context cleanup failed (non-fatal)", { dir, error: message });
    }
  }
}
```

### Pattern 3: WorkflowRunner Integration Points

**What:** Three specific hook points in WorkflowRunner where new modules are integrated.
**When to use:** Modifying existing WorkflowRunner methods.

**Hook 1 - startNode (before PTY spawn):**
```typescript
private async startNode(run, nodeIndex): Promise<void> {
  const node = run.nodes[nodeIndex];

  // NEW: Resolve workingDir from team fsPath if empty
  // (workingDir should already be set by RunService.createRun)

  // NEW: Assemble command from prompt
  const assembledCommand = assembleCommand(node.prompt || "", node.autoProceed);
  const command = assembledCommand || node.command; // fallback to stored command

  // NEW: Setup context directory + task-prompt.md
  await setupContext(node.workingDir, node.prompt || "", node.autoProceed);

  // ... existing transition, PTY spawn (using `command` instead of `node.command`)
  ptyManager.spawn({
    ...existingConfig,
    command: command,  // Use assembled command
  });
}
```

**Hook 2 - handleNodeExit (after successful exit, before advanceToNextNode):**
```typescript
private async handleNodeExit(...): Promise<void> {
  // ... existing CHECKING transition ...

  if (exitCode === 0 && autoProceed) {
    await transitionNode(runId, nodeId, "CHECKING", "COMPLETE", { finishedAt });

    // NEW: Relay output.md to next node (if there is one)
    if (nodeIndex + 1 < totalNodes) {
      const freshRun = await RunModel.findOne({ runId }).exec();
      if (freshRun) {
        const currentNode = freshRun.nodes[nodeIndex];
        const nextNode = freshRun.nodes[nodeIndex + 1];
        await relayOutput(currentNode.workingDir, nextNode.workingDir);
      }
    }

    await this.advanceToNextNode(runId, nodeIndex, totalNodes);
  } else if (exitCode === 0 && !autoProceed) {
    // ... same relay logic for approved-then-advance flow
  }
}
```

**Hook 3 - Finalization (cancel + completion):**
```typescript
// In cancel() and in advanceToNextNode when all complete:
// NEW: Collect all node workingDirs and cleanupContext
const allWorkingDirs = nodes.map(n => n.workingDir).filter(Boolean);
await cleanupContext(allWorkingDirs);
```

### Pattern 4: WorkingDir Resolution from Team fsPath

**What:** At run creation time, resolve each node's workingDir from the Team document's fsPath.
**When to use:** In `RunService.createRun()` when building RunNode array.

```typescript
// In RunService.createRun():
// After topological sort, for each node:
const team = await TeamModel.findById(node.teamId).lean().exec();
const workingDir = team?.fsPath || node.config.workingDir;
```

**Important consideration:** This requires fetching Team documents during run creation. Since teams are already loaded for other purposes and the pipeline is small (typically 2-5 nodes), N+1 is acceptable. Alternatively, batch-fetch all unique team IDs with `Team.find({ _id: { $in: teamIds } })`.

### Pattern 5: NodeConfigPanel UI Restructure

**What:** Reorganize config panel to show prompt as primary field, hide power-user fields behind Advanced toggle.
**When to use:** Modifying `NodeConfigPanel.tsx`.

```
Current layout:          New layout:
- Label                  - Label
- Command                - Prompt (textarea, large)
- Working Directory      - Auto Proceed (toggle)
- Read Paths             - Timeout
- Write Paths            - Environment Variables
- Timeout                - [Advanced] toggle
- Auto Proceed             - Command (readonly hint: auto-generated)
- Environment Variables    - Working Directory
                           - Read Paths
                           - Write Paths
```

Use `useState<boolean>(false)` for `showAdvanced` local state (no need for store, only one component uses it).

### Anti-Patterns to Avoid

- **Storing assembled command in workflow/DB:** The command is computed at runtime. Storing it couples user config to CLI syntax and breaks when command format changes.
- **Accumulating all previous outputs:** Only relay the immediately previous node's output.md. Accumulation causes token explosion.
- **Synchronous file operations in runner:** All fs operations (mkdir, cp, rm) must be async to avoid blocking the event loop.
- **Hard-failing on cleanup errors:** Cleanup of context/output.md must be non-fatal. Use try-catch and log warnings.
- **Skipping context directory creation:** Always create `context/` before spawning, even if no input.md will be relayed. The agent may check for the directory.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Random ID generation | Custom Math.random string | nanoid | Collision-resistant, URL-safe, consistent with client |
| File copy | readFile + writeFile | fs.copyFile | Atomic, handles edge cases, better performance |
| Directory removal | Manual recursive unlink | rm({ recursive: true, force: true }) | Built-in recursive, handles missing files with force |
| Shell escaping | Manual regex | Escape double quotes in prompt | Minimal escaping needed since command uses double-quote wrapping |

**Key insight:** The file operations in this phase are simple (single file copy, directory create/delete). Node.js built-in fs/promises handles everything without external libraries.

## Common Pitfalls

### Pitfall 1: Shell Injection in Prompt Text
**What goes wrong:** User's prompt text containing shell metacharacters (`$`, backticks, etc.) could be interpreted by the shell when passed via `claude -p "..."`.
**Why it happens:** The command is constructed as a string and passed to `pty.spawn(shell, ['-c', command])`, where `command` is interpreted by the shell.
**How to avoid:** Escape double quotes within the prompt. The existing PTY spawn uses `shell -c command` pattern. For the `-p` flag, the prompt is wrapped in double quotes. Escape `"` to `\"` and `$` to `\$` and backticks to `\`` within the prompt string. Alternatively, consider writing the full prompt to a temp file and using `claude -p "$(cat /path/to/prompt.md)"` but this adds complexity.
**Warning signs:** Prompts containing `$HOME`, backtick commands, or double quotes fail or execute unexpectedly.

**Recommendation:** For v1, escape double quotes and dollar signs. The prompt is user-provided local content (single-user tool), so injection risk is self-inflicted. Document the escaping approach in the assembler.

### Pitfall 2: Race Condition on output.md Read
**What goes wrong:** The orchestrator reads output.md before the node's process has fully flushed its writes.
**Why it happens:** The onExit callback fires when the PTY process exits, but file writes may still be buffering in the OS.
**How to avoid:** This is mitigated by the CHECKING intermediate state. By the time handleNodeExit processes the exit code, performs state transitions, and reaches the relay logic, the OS has flushed file buffers. The existing 80ms batch flush + CHECKING state provides sufficient delay.
**Warning signs:** output.md is empty or truncated during relay.

### Pitfall 3: Missing Team fsPath During Run Creation
**What goes wrong:** RunService.createRun tries to resolve team fsPath but the team has been deleted between workflow save and run start.
**Why it happens:** Workflows store teamId references. If the team is deleted, the fsPath lookup fails.
**How to avoid:** Handle null team gracefully in createRun - fall back to the stored workingDir from NodeConfig. Log a warning. The existing workingDir field serves as fallback.
**Warning signs:** Run creation fails with "Team not found" error.

### Pitfall 4: context/ Directory Conflicts with Team Files
**What goes wrong:** A team's own codebase already has a `context/` directory, and the orchestrator's cleanup deletes it.
**Why it happens:** `rm(context/, { recursive: true, force: true })` removes everything in the directory.
**How to avoid:** During cleanup, only remove files the orchestrator created: `context/input.md`, `context/task-prompt.md`, and `output.md`. If the context/ directory is empty after removing these files, remove it. Otherwise leave it. Use a targeted cleanup approach.
**Warning signs:** Team's own context/ files are deleted after a run.

**Revised cleanup approach:**
```typescript
// Remove only orchestrator-managed files
await rm(path.join(dir, "context", "input.md"), { force: true });
await rm(path.join(dir, "context", "task-prompt.md"), { force: true });
await rm(path.join(dir, "output.md"), { force: true });
// Attempt to remove context/ dir only if empty
try {
  await rmdir(path.join(dir, "context")); // throws if not empty
} catch { /* directory not empty or doesn't exist - fine */ }
```

### Pitfall 5: Backward Compatibility with Existing Workflows
**What goes wrong:** Existing saved workflows have no `prompt` field. Loading them causes undefined errors.
**Why it happens:** Mongoose schema defaults handle DB documents, but the TypeScript interface change can cause client-side issues with stale data.
**How to avoid:** Use `prompt: ""` as default in both Mongoose schema and DEFAULT_NODE_CONFIG. The command-assembler returns empty string for empty prompt, falling back to stored command. This ensures old workflows with manual commands continue to work.
**Warning signs:** Old workflows fail to load or execute after upgrade.

### Pitfall 6: nanoid Import in Server ESM
**What goes wrong:** nanoid v5 is ESM-only. If the server import is not configured correctly, the import fails.
**Why it happens:** The server uses `"type": "module"` in package.json, so ESM imports work. But if there's a mismatch in tsconfig module resolution, it can fail.
**How to avoid:** Server already successfully imports strip-ansi (also ESM-only) using dynamic import. nanoid can use static import since the server is configured as ESM (`"type": "module"`).
**Warning signs:** `ERR_REQUIRE_ESM` or import resolution errors.

## Code Examples

### Command Assembler Tests

```typescript
// packages/server/src/__tests__/command-assembler.test.ts
import { describe, it, expect } from "vitest";
import { assembleCommand } from "../runner/command-assembler.js";

describe("assembleCommand", () => {
  it("returns claude -p with prompt and suffix for autoProceed=true", () => {
    const result = assembleCommand("Analyze the codebase", true);
    expect(result).toContain('claude -p "');
    expect(result).toContain("Analyze the codebase");
    expect(result).toContain("context/input.md");
    expect(result).toContain("output.md");
  });

  it("returns plain claude for autoProceed=false", () => {
    const result = assembleCommand("Review the PR", false);
    expect(result).toBe("claude");
  });

  it("returns empty string for empty prompt", () => {
    const result = assembleCommand("", true);
    expect(result).toBe("");
  });

  it("escapes double quotes in prompt", () => {
    const result = assembleCommand('Fix the "broken" test', true);
    expect(result).toContain('\\"broken\\"');
  });
});
```

### Context Relay Tests

```typescript
// packages/server/src/__tests__/context-relay.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("fs/promises", () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
  writeFile: vi.fn().mockResolvedValue(undefined),
  copyFile: vi.fn().mockResolvedValue(undefined),
  rm: vi.fn().mockResolvedValue(undefined),
  rmdir: vi.fn().mockResolvedValue(undefined),
  stat: vi.fn().mockResolvedValue({ isFile: () => true }),
}));

vi.mock("../logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { mkdir, writeFile, copyFile, rm, stat } from "fs/promises";
import { setupContext, relayOutput, cleanupContext } from "../runner/context-relay.js";

describe("setupContext", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("creates context/ directory", async () => {
    await setupContext("/teams/alpha", "Do analysis", true);
    expect(mkdir).toHaveBeenCalledWith("/teams/alpha/context", { recursive: true });
  });

  it("writes task-prompt.md for interactive nodes", async () => {
    await setupContext("/teams/alpha", "Review code", false);
    expect(writeFile).toHaveBeenCalledWith(
      "/teams/alpha/context/task-prompt.md",
      "Review code",
      "utf-8",
    );
  });
});

describe("relayOutput", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("copies output.md to next node context/input.md", async () => {
    const result = await relayOutput("/teams/alpha", "/teams/beta");
    expect(copyFile).toHaveBeenCalledWith(
      "/teams/alpha/output.md",
      "/teams/beta/context/input.md",
    );
    expect(result).toBe(true);
  });

  it("returns false when output.md does not exist", async () => {
    (stat as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("ENOENT"));
    const result = await relayOutput("/teams/alpha", "/teams/beta");
    expect(result).toBe(false);
    expect(copyFile).not.toHaveBeenCalled();
  });
});
```

### RunControls with TaskName Input

```typescript
// In RunControls.tsx:
const [taskName, setTaskName] = useState<string>("");

// In JSX, between mode toggle and run button:
<input
  type="text"
  className="run-controls__task-name"
  value={taskName}
  onChange={(e) => setTaskName(e.target.value)}
  placeholder={t("canvas.taskNamePlaceholder")}
  data-testid="task-name-input"
/>

// In handleRun:
void startRun(currentWorkflow._id, selectedMode, taskName || undefined);
```

### NodeConfig Prompt Field Addition

```typescript
// packages/shared/src/types/workflow.ts
export interface NodeConfig {
  prompt: string;           // NEW: what this team should do
  command: string;          // Existing: now auto-generated, advanced override
  workingDir: string;
  readPaths: string[];
  writePaths: string[];
  autoProceed: boolean;
  timeoutSeconds: number;
  envOverrides: Record<string, string>;
}
```

### Run TaskName Field Addition

```typescript
// packages/shared/src/types/run.ts
export interface Run {
  // ... existing fields ...
  taskName: string;         // NEW: user-provided or auto-generated task identifier
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual command entry | Prompt-centric with auto-generated command | Phase 14 | Users only need to write what they want, not how to invoke CLI |
| No context relay | Automatic output.md -> input.md relay | Phase 14 | Pipeline nodes share context without manual setup |
| All config fields visible | Primary fields visible, Advanced toggle for power users | Phase 14 | Reduced cognitive load for typical usage |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.x |
| Config file | Root `vitest.config.ts` with workspace projects |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| prompt-config-1 | NodeConfig has prompt field | unit | `npm test -- --run packages/shared` | Needs update (types.test.ts) |
| prompt-config-2 | Command assembled from prompt at runtime | unit | `npm test -- --run packages/server` | Wave 0: command-assembler.test.ts |
| prompt-config-3 | NodeConfigPanel shows prompt primary, Advanced toggle | component | `npm test -- --run packages/client` | Needs update (NodeConfigPanel.test.tsx) |
| prompt-config-4 | Default node creation with empty prompt | unit | `npm test -- --run packages/client` | Needs update (workflowStore.test.ts) |
| prompt-config-5 | Task name on run creation | unit | `npm test -- --run packages/server` | Needs update (run-service.test.ts) |
| prompt-config-6 | Task name UI in RunControls | component | `npm test -- --run packages/client` | Needs update (RunControls.test.tsx) |
| prompt-config-7 | Prompt suffix injection | unit | `npm test -- --run packages/server` | Wave 0: command-assembler.test.ts |
| context-relay-1 | output.md copied to next node's context/input.md | unit | `npm test -- --run packages/server` | Wave 0: context-relay.test.ts |
| context-relay-2 | context/ dir created before spawn | unit | `npm test -- --run packages/server` | Wave 0: context-relay.test.ts |
| context-relay-3 | task-prompt.md written for interactive nodes | unit | `npm test -- --run packages/server` | Wave 0: context-relay.test.ts |
| context-relay-4 | Cleanup on terminal state | unit | `npm test -- --run packages/server` | Wave 0: context-relay.test.ts |
| context-relay-5 | Cleanup failure is non-fatal | unit | `npm test -- --run packages/server` | Wave 0: context-relay.test.ts |

### Sampling Rate
- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/server/src/__tests__/command-assembler.test.ts` -- covers prompt-config-2, prompt-config-7
- [ ] `packages/server/src/__tests__/context-relay.test.ts` -- covers context-relay-1 through context-relay-5
- [ ] Server dependency: `npm install nanoid@^5.1.7` in packages/server

## Open Questions

1. **Shell Escaping Depth**
   - What we know: Double quotes must be escaped. Dollar signs and backticks could be problematic in shell -c context.
   - What's unclear: How thorough the escaping needs to be given this is a single-user local tool.
   - Recommendation: Escape `"`, `$`, and backticks. Document as v1 approach. If issues arise, consider writing prompt to a temp file and using `claude -p "$(cat /tmp/prompt.md)"`.

2. **Context Relay During Rerun**
   - What we know: Rerun resets downstream nodes and re-executes from a specific node.
   - What's unclear: Should context relay also re-run from the rerun point? If rerunning node 2 of 3, should node 2's output.md be relayed to node 3?
   - Recommendation: Yes, the existing handleNodeExit + advanceToNextNode flow already handles this correctly. The relay logic runs on every successful exit, including reruns.

3. **Working Directory for Symlinked Teams**
   - What we know: Teams imported via local path use symlinks. fsPath points to the symlink target.
   - What's unclear: Whether context/output.md should be written into the symlink target (the actual team directory) or a copy.
   - Recommendation: Write into the symlink target (fsPath). This is by design -- Claude Code works best when running inside the project directory with CLAUDE.md. Context files are cleaned up after run completion.

## Sources

### Primary (HIGH confidence)
- Codebase inspection: `packages/server/src/runner/workflow-runner.ts` -- current WorkflowRunner implementation with all hook points
- Codebase inspection: `packages/server/src/services/run-service.ts` -- current RunService.createRun with topological sort and RunNode building
- Codebase inspection: `packages/server/src/runner/pty-manager.ts` -- PTYSpawnConfig interface showing current command/workingDir usage
- Codebase inspection: `packages/shared/src/types/workflow.ts` -- current NodeConfig interface
- Codebase inspection: `packages/shared/src/types/run.ts` -- current Run/RunNode interfaces
- OpenSpec design: `openspec/changes/pipeline-auto-config/design.md` -- locked architectural decisions
- OpenSpec specs: `openspec/changes/pipeline-auto-config/specs/prompt-config/spec.md` -- 7 requirements
- OpenSpec specs: `openspec/changes/pipeline-auto-config/specs/context-relay/spec.md` -- 5 requirements

### Secondary (MEDIUM confidence)
- Node.js 22 LTS fs/promises API: copyFile, rm, mkdir, stat -- well-established APIs
- nanoid v5 ESM compatibility: verified by client package already using it successfully in the same monorepo

### Tertiary (LOW confidence)
- Shell escaping approach for claude -p: needs validation with actual Claude CLI behavior for complex prompts

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new external dependencies needed (except nanoid which is already in monorepo)
- Architecture: HIGH - all hook points clearly identified in existing WorkflowRunner, additive changes only
- Pitfalls: HIGH - thorough analysis of shell injection, race conditions, backward compatibility, and file conflicts
- UI changes: HIGH - existing NodeConfigPanel and RunControls are simple components with clear modification points

**Research date:** 2026-03-24
**Valid until:** 2026-04-24 (stable -- internal codebase patterns, no fast-moving external dependencies)
