## Why

Round 1 introduced a Prompt node kind on the canvas, identified by the sentinel `teamSlug === "__prompt__"`. The UI supports dragging, configuring, wiring, saving, and loading these nodes. However, the server-side workflow runner currently looks up a team record by `teamId` to resolve its `fsPath`, `entrySkill`, working directory, and environment — a prompt node has none of those. Attempting to run a workflow containing a prompt node today either errors on team lookup or silently falls through to default behaviour that doesn't match the user's intent.

The PromptChain feature (legacy `/chains`) already has server-side logic that runs a sequence of pure-prompt steps without a team backing. This change generalises that logic into the main `workflow-runner` so prompt nodes and team nodes can execute in the same pipeline.

## What Changes

- **New** `isPromptNode(node)` helper on the server side, using the same sentinel check as the client (`teamSlug === "__prompt__"` or `teamId === "__prompt__"`)
- **Modified** `workflow-runner`:
  - Before each node, branch on `isPromptNode(node)`:
    - **Prompt node path**: skip the team lookup, skip the entry-skill prefix, use the run's workspace root as `workingDir`, inherit no team-specific env overrides, and assemble the CLI command as `claude -p "<assembled prompt>"`
    - **Team node path**: unchanged — team lookup, entry skill, team-relative workingDir, env overrides continue to apply
- **Modified** `command-assembler`:
  - Accept an optional `isPromptNode: boolean` in `AssembleOptions`
  - When true, do NOT prepend `/<entrySkill> ` regardless of what the caller passes in
  - All other logic (`{{node:<id>}}` reference expansion, follow-up suffix, model flag, shell escaping) applies unchanged
- **Modified** `context-relay` (if applicable): prompt nodes still receive the previous node's output as context; the pipe from upstream node output into the prompt is unchanged
- **Modified** node classification: `NodeType` in shared types SHALL expose `"team" | "prompt"` where `"prompt"` is derived at runtime from the sentinel; no schema migration
- **Preserved** client-side sentinel encoding — no change to saved workflow documents
- **Modified** run node snapshot: include the node's kind in the snapshot so post-run inspection and the UI's Live tab correctly render the right chrome per node

## Capabilities

### New Capabilities

- `prompt-node-runtime`: the server-side execution contract for prompt-kind nodes — when to short-circuit team lookup, how to build the working directory, how to assemble the CLI command, and how prompt-node logs + status reporting mirror team-node behaviour.

### Modified Capabilities

_None._ The existing `chat-execution` spec covers chat-turn flow at a higher level and already accommodates prompt-only invocations. The `prompt-chain` (`chains` feature) capability continues to exist but will, over time, be superseded by the unified workflow runner once the legacy `/chains` UI is retired.

## Impact

- **Affected code**
  - New: `packages/server/src/runner/prompt-node.ts` — sentinel detection helper + runtime configuration factory
  - Modified: `packages/server/src/runner/workflow-runner.ts` — branch on node kind
  - Modified: `packages/server/src/runner/command-assembler.ts` — respect `isPromptNode` to skip entry-skill prefix
  - Modified: `packages/server/src/services/run-service.ts` — run node snapshot includes `kind: "team" | "prompt"`
  - Modified: `packages/shared/src/types/run.ts` — `RunNode` gains `kind?: "team" | "prompt"` (optional for back-compat)
  - Modified: `packages/client/src/components/execution/*` — render prompt-kind nodes without team chrome during Live view
- **Tests**:
  - New: `prompt-node.test.ts` — detection helper
  - New: `command-assembler.test.ts` — new cases: prompt node with empty prompt fails validation; prompt node with `{{node:<id>}}` still resolves
  - New: `workflow-runner.test.ts` — integration: workflow with one team node + one prompt node runs to completion with expected command strings
- **APIs**: no breaking changes. `GET /runs/:id` response grows an optional `kind` on each node. `POST /runs` accepts a workflow with prompt nodes (already did, now it actually executes them).
- **Runtime**: prompt nodes spawn a `claude -p` process using the run's workspace root. No file writes to team folders. Env vars default to the run-level env overrides only.
- **Backward compatibility**: existing workflows without prompt nodes execute byte-for-byte identically. Runs stored before this change show `kind: undefined` and the UI falls back to team rendering (matches current behaviour).

## Out of Scope

- A canvas-level editor for prompt templates shared across nodes — deferred
- Prompt node logging to a team-owned workspace — prompt nodes write to the run workspace root only
- Model provider abstraction (Claude-only today) — unchanged
- Retiring the legacy `PromptChain` (`/chains`) route and its separate runner — a follow-up cleanup change once the Activity + Workflow flows are proven
