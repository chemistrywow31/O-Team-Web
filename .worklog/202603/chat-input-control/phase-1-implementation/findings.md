# Findings

## chatPtyManager API
`chatPtyManager` (singleton exported from `chat-pty-manager.ts`) has `hasSession(runId, nodeId): boolean` and `killChat(runId, nodeId): Promise<void>`. The `killChat` is already graceful (SIGTERM + 5s SIGKILL timeout). Source: `chat-pty-manager.ts`.

## isSending vs isExecuting distinction
`isSending` only covers the brief API call to submit the prompt. `isExecuting` needs to remain true from submission until `chat:complete` arrives (potentially minutes). These must be separate state variables. Source: spec requirement + existing hook analysis.

## editLastMessage scope
The spec requires removing both the user's last message AND any subsequent assistant messages. The implementation removes everything from the last user message index onwards. Multiple "subsequent" messages can exist (streaming assistant text, tool messages, complete messages from a prior exchange before the user typed again).

## Pre-existing test failures
The following test files have failures that predate this implementation (confirmed via git stash):
- `packages/client/src/__tests__/ExecutionPanel.test.tsx` (3 failures)
- `packages/client/src/__tests__/DashboardPage.test.tsx`
- `packages/client/src/__tests__/DashboardRunCard.test.tsx` (13 failures)
- `packages/server/src/__tests__/run-service.test.ts` (9 failures)

These were not introduced by this change.

## ChatInput wrapping in inputRow div
The original ChatInput returned a bare `<textarea>`. The Stop button requires sibling layout, which required wrapping in a flex container. This is a structural change to the rendered output (adds one div), but does not break existing tests because tests check for `data-testid="chat-input"` which remains on the textarea.
