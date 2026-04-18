## Context

The execution system currently uses PTYManager to spawn `claude` CLI in interactive or `-p` mode, streaming raw terminal output to xterm.js via Socket.IO. Chat mode only activates after a node completes and enters PAUSED_FOR_REVIEW. This change replaces the entire terminal-based flow with structured JSON streaming from `claude -p --output-format stream-json --verbose`, rendered in the existing chat bubble UI.

Existing patterns to follow:
- **ChatPtyManager**: Already handles PTY lifecycle for chat sessions, can be reused
- **useChat hook**: Manages chat message state, Socket.IO event routing via CustomEvents
- **ChatBubble/ChatInput**: Existing components for message rendering and input
- **command-assembler.ts**: Central place to modify CLI flags
- **Socket.IO event pattern**: run-events.ts emit helpers, useRunSocket CustomEvent dispatch

## Goals / Non-Goals

**Goals:**
- All execution output displayed as structured chat bubbles (text + tool-use indicators)
- Users write complete prompts, get streaming responses
- Auto-proceed nodes auto-advance after completion
- Step-by-step nodes allow approval or follow-up prompts
- Run History page provides Cancel/Delete for stuck runs

**Non-Goals:**
- Multi-turn conversation with memory (each prompt is independent `claude -p` call)
- Custom Anthropic API integration (we stay on Claude CLI)
- Modifying the backend run state machine (PENDING→RUNNING→CHECKING→COMPLETE still works)
- Preserving Terminal Tab as an alternative view

## Decisions

### D1: Use `claude -p --output-format stream-json --verbose` for all execution

Replace both `claude` (interactive) and `claude -p "..."` (auto) with `claude -p "<prompt>" --output-format stream-json --verbose`. This gives structured JSON on stdout that can be parsed line-by-line.

**Alternatives considered:**
- Embed xterm.js in chat bubbles: Over-complex, still shows raw ANSI
- Call Anthropic API directly: Loses MCP tools, CLAUDE.md context, project awareness

### D2: New JSON line parser module (json-stream-parser.ts)

Create a new module that reads stdout line-by-line, parses JSON, and emits structured events. Filter out system/init events, only forward: `assistant` (text + tool_use), `result`.

**Event mapping:**
```
stdout JSON type=assistant, content.type=text      → chat:message {contentType:"text", text}
stdout JSON type=assistant, content.type=tool_use  → chat:message {contentType:"tool_use", toolName, input}
stdout JSON type=result                            → chat:complete {result, durationMs, stopReason}
```

### D3: Reuse ChatPtyManager for process lifecycle

ChatPtyManager already handles spawn, stdin write, kill with grace. Instead of routing through PTYManager (which has log streams, timeout timers), use ChatPtyManager directly from startNode. Modify its onOutput callback to parse JSON instead of raw forwarding.

### D4: ExecutionPanel becomes chat-only

Remove TerminalTab component and the tab switching logic. ExecutionPanel renders ChatTab directly. The activeTab state in uiStore becomes unnecessary for terminal/chat switching.

### D5: Follow-up prompts spawn new process

When user submits a follow-up after execution completes, the backend spawns a fresh `claude -p` with the new prompt. The chat view accumulates all messages (original prompt, first response, follow-up, second response) in a single scrollable list.

### D6: DELETE /runs/:runId endpoint

New endpoint that:
1. Checks run is in terminal state (COMPLETE/ERROR/CANCELLED)
2. Deletes the MongoDB document
3. Removes the workspace directory (rm -rf data/runs/{runId}/)

### D7: RunDetailPanel action buttons

Add Cancel (for RUNNING/PAUSED) and Delete (for terminal states) buttons to RunDetailPanel header. Cancel calls existing POST /cancel endpoint. Delete calls new DELETE endpoint.

## Risks / Trade-offs

- **[No multi-turn memory]** → Each follow-up `claude -p` call starts fresh. Mitigation: Claude CLI reads the working directory and CLAUDE.md, providing project context. Previous output.md serves as context.
- **[stream-json requires --verbose]** → The `--verbose` flag is required alongside `--output-format stream-json` in `-p` mode. This adds system/init events to stdout, which the parser must filter out.
- **[Terminal power users]** → Removing Terminal Tab means no raw terminal access. Mitigation: Users can SSH to the server or run CLI manually. This is a deliberate UX simplification.
