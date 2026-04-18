---
name: node-pty-runner
description: node-pty 1.x PTY management + WorkflowRunner state machine for O-Team execution engine
metadata:
  author: o-team
  version: "1.0"
  stack: "node-pty 1.x, tree-kill 1.x, strip-ansi 7.x"
---

# node-pty + Workflow Runner Skill

Execution engine patterns for O-Team pipeline orchestration.

## Stack Versions

- node-pty 1.x — Pseudo-terminal process management
- tree-kill 1.x — Recursive process tree termination
- strip-ansi 7.x — Strip ANSI escape codes for clean logs

## Node State Machine

```
PENDING → RUNNING → CHECKING → COMPLETE (autoProceed=true)
                              → PAUSED_FOR_REVIEW (autoProceed=false)
                  → ERROR (exit≠0 or timeout)

PAUSED_FOR_REVIEW → COMPLETE (/approve)
                  → RUNNING (/rerun)

ERROR → RUNNING (/rerun)
      → run CANCELLED (/cancel)
```

## WorkflowRunner Service Interface

```typescript
class WorkflowRunner {
  async start(runId: string): Promise<void>;
  async startNode(runId: string, nodeIndex: number): Promise<void>;
  async pauseForReview(runId: string, nodeId: string): Promise<void>;
  async approveNode(runId: string, nodeId: string): Promise<void>;
  async rerunNode(runId: string, nodeId: string): Promise<void>;
  async cancel(runId: string): Promise<void>;
  async sendChat(runId: string, nodeId: string, message: string): Promise<void>;
}
```

## PTY Session Management

### Session Structure

```typescript
interface NodePtySession {
  pty: IPty;                      // node-pty instance
  nodeId: string;
  runId: string;
  rawLogStream: fs.WriteStream;
  cleanLogStream: fs.WriteStream;
  buffer: string;                 // 80ms batch buffer
  flushInterval: NodeJS.Timeout;
  timeoutHandle: NodeJS.Timeout;
  chatPty?: IPty;                 // Chat mode second PTY
}
```

### PTY Spawn Configuration

```typescript
const pty = nodePty.spawn(shell, ['-c', node.config.command], {
  name: 'xterm-256color',
  cols: 220,
  rows: 50,
  cwd: path.join(run.workspaceRoot, node.config.workingDir),
  env: {
    ...process.env,
    ...node.config.envOverrides,
    ANTHROPIC_API_KEY: resolvedApiKey(),
    FORCE_COLOR: '1',
    READ_PATHS: node.config.readPaths.join(':'),
    WRITE_PATHS: node.config.writePaths.join(':'),
    WORKSPACE_ROOT: run.workspaceRoot,
  },
});
```

### 80ms Batch Flush

Buffer PTY output and flush every 80ms to Socket.IO:

```typescript
session.flushInterval = setInterval(() => {
  if (session.buffer.length > 0) {
    io.to(`run:${runId}:node:${nodeId}`).emit('pty:output', {
      event: 'pty:output',
      nodeId,
      source: 'pty',
      data: session.buffer,
    });
    session.buffer = '';
  }
}, 80);
```

### Dual Log Streams

Each node writes two log files:
- `.raw.log` — Full ANSI output (for replay)
- `.clean.log` — strip-ansi plain text (for search/display)

```typescript
pty.onData((data: string) => {
  session.buffer += data;
  session.rawLogStream.write(data);
  session.cleanLogStream.write(stripAnsi(data));
});
```

### Timeout Handling

Two-stage termination: SIGTERM → 5s delay → SIGKILL

```typescript
session.timeoutHandle = setTimeout(async () => {
  await treeKill(session.pty.pid, 'SIGTERM');
  setTimeout(async () => {
    await treeKill(session.pty.pid, 'SIGKILL');
  }, 5000);
  await updateNodeState(runId, nodeId, 'ERROR', 'Execution timeout');
}, node.config.timeoutSeconds * 1000);
```

## Chat Mode

Activated when node enters `PAUSED_FOR_REVIEW`:

1. Spawn second CLI PTY (`chatPty`) in team directory, using same `node.config.command`
2. Auto-generate `{workspace}/.chat-context-{nodeId}.md` with:
   - Current node info (label, team, status)
   - Previous execution summary (last 5000 chars of clean.log)
   - Workspace directory tree (3 levels deep)
   - Instructions for the AI
3. Stream `chatPty` output to same Socket.IO room with `source: 'chat'`
4. `POST /chat` writes message to `chatPty.write()`
5. `/approve` message triggers `approveNode()` and kills `chatPty`
6. Delete `.chat-context-*` temp files when chat ends

## Crash Recovery

On server restart, recover runs with state `RUNNING` or `PAUSED`:

```typescript
async function recoverRuns(): Promise<void> {
  const activeRuns = await Run.find({
    state: { $in: ['RUNNING', 'PAUSED'] }
  });

  for (const run of activeRuns) {
    const runningNode = run.nodes.find(n => n.state === 'RUNNING');
    if (runningNode) {
      // CLI process died with server — mark ERROR
      await updateNodeState(run._id, runningNode.nodeId, 'ERROR',
        'Server restarted during execution');
      await updateRunState(run._id, 'PAUSED');
      emitNodeState(run.runId, runningNode.nodeId, 'ERROR');
    }
    // PAUSED_FOR_REVIEW nodes: keep state, no PTY spawn
    // chatPty cannot be recovered — user reconnects and re-opens chat
    const pausedNode = run.nodes.find(n => n.state === 'PAUSED_FOR_REVIEW');
    if (pausedNode && !runningNode) {
      emitNodeState(run.runId, pausedNode.nodeId, 'PAUSED_FOR_REVIEW');
    }
  }
}
```

## Resource Limits

| Limit | Value | Notes |
|-------|-------|-------|
| Execution timeout | 30 min per node (configurable) | SIGTERM → 5s → SIGKILL |
| Concurrency | 1 node at a time | Pipeline is linear serial |
| Upload size | 100MB (configurable) | `UPLOAD_MAX_MB` env var |

## Anti-Patterns

- Never skip tree-kill for process cleanup — child processes will leak
- Never send raw PTY output directly — always batch with 80ms buffer
- Never store PTY session state only in memory — log to disk for crash recovery
- Never allow a node to run without a timeout handle
- Never skip the CHECKING state — always validate exit code before transitioning
