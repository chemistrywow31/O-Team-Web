# Decisions

## Decision: import chatPtyManager directly in chat router (not via workflowRunner)
**Chosen**: Import `chatPtyManager` singleton directly in `chat.router.ts`.
**Rationale**: The cancel-prompt endpoint is a thin operation — check session existence, kill it. Routing through workflowRunner would add indirection without benefit. The spec says "call chatPtyManager.killChat()" directly.
**Alternatives considered**: Add `cancelPrompt(runId, nodeId)` to WorkflowRunner. Rejected: unnecessary coupling, more code for no benefit.
**Evidence**: spec.md line 11 says "killed via chatPtyManager.killChat()"; chat.router.ts already uses direct imports for RunService.

## Decision: isExecuting set true on sendMessage, cleared on chat:complete event
**Chosen**: `isExecuting = true` immediately in `sendMessage` (before API call), cleared in `handleChatComplete` event handler.
**Rationale**: The execution starts the moment the user sends — from their perspective. The `isSending` flag covers the short HTTP call, `isExecuting` covers the full streaming period.
**Alternatives considered**: Set `isExecuting` only after API call resolves. Rejected: brief window where button wouldn't show Stop.
**Evidence**: findings.md — isSending vs isExecuting distinction.

## Decision: editLastMessage removes all messages from last user message onwards
**Chosen**: Slice `messages` array at the index of the last user message (exclusive).
**Rationale**: Spec says "the user's last message is removed from chat" and "AI's partial response is removed". "All subsequent messages" captures tool messages, streaming text, and complete messages.
**Alternatives considered**: Remove only the last user + last assistant pair. Rejected: there could be multiple tool messages between them.

## Decision: cancelCurrentPrompt marks last assistant message as interrupted (optimistic)
**Chosen**: After calling the API, immediately update the last assistant message with `interrupted: true` on the client side.
**Rationale**: The server kill is async (SIGTERM + grace period). We don't wait for a server-pushed event. The interrupted label provides immediate UI feedback.
**Alternatives considered**: Wait for a server-pushed "cancelled" event. Rejected: adds complexity and latency; spec says "partial AI response remains visible marked as interrupted".

## Decision: ChatInput wrapped in inputRow div for Stop button layout
**Chosen**: Added `.inputRow` flex wrapper div containing both textarea and stop button.
**Rationale**: Stop button must appear alongside the textarea without breaking the textarea's flex-1 growth. A sibling flex container is the standard approach.
**Alternatives considered**: Position the stop button absolutely inside the textarea. Rejected: fragile, harder to maintain.
**Evidence**: findings.md — ChatInput wrapping.
