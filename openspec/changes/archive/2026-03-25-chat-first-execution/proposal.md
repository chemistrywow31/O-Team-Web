## Why

The current execution experience forces users through a terminal (xterm.js) showing raw Claude CLI output with ANSI codes, status bars, and spinner animations. This is confusing for non-technical users and provides a poor UX. The Chat Tab only appears after a node completes and enters PAUSED_FOR_REVIEW — users must watch the terminal first, then switch to chat. Additionally, stale runs from abnormal browser closures block new runs with 409 errors, and there's no UI to manage or clean up these stuck runs.

## What Changes

### Chat-First Execution
- Replace terminal-based execution with chat UI as the primary experience
- Use `claude -p --output-format stream-json --verbose` instead of interactive `claude` CLI
- Parse structured JSON stream into chat bubbles (text, tool-use indicators, completion status)
- Auto-proceed nodes run automatically, display results in chat, and advance
- Step-by-step nodes display results and wait for user approval or follow-up prompt
- Remove Terminal Tab entirely from ExecutionPanel
- System encourages users to write complete, detailed prompts upfront

### Run Management
- Add Cancel/Delete buttons to Run Detail Panel in Run History page
- Display run duration and node progress in Run List items
- Allow creating new runs regardless of existing active runs (remove 409 guard)

## Capabilities

### New Capabilities
- `chat-execution`: Chat-based node execution with structured JSON streaming
- `run-management`: Cancel, delete, and monitor runs from Run History page

### Modified Capabilities
- (none — Terminal Tab is removed, not modified)

## Impact

- **Backend**: Modify command-assembler to output stream-json flags, new JSON line parser in WorkflowRunner, new structured socket events (chat:text, chat:tool-use, chat:complete), DELETE /runs/:id endpoint
- **Frontend**: ChatTab becomes primary execution view, ChatBubble upgraded with markdown/tool-use rendering, Terminal Tab and TerminalTab component removed from ExecutionPanel, RunDetailPanel gains action buttons
- **Shared types**: New socket event types for structured chat, RunAction types
