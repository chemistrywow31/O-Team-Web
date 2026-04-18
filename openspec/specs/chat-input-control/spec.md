## ADDED Requirements

### Requirement: Cancel in-progress prompt execution
The system SHALL allow users to cancel a follow-up prompt that is currently executing. When a `claude -p` process is running in response to a user's follow-up prompt, a Stop button SHALL appear in the chat input bar. Clicking Stop SHALL kill the running process, discard partial output, and return the node to PAUSED_FOR_REVIEW state so the user can send a corrected prompt.

#### Scenario: Cancel a running follow-up prompt
- **WHEN** the user has sent a follow-up prompt
- **AND** the `claude -p` process is still running (streaming output)
- **THEN** a Stop button appears next to the input bar
- **AND** clicking Stop kills the running process via `chatPtyManager.killChat()`
- **AND** the node remains in PAUSED_FOR_REVIEW state
- **AND** the input bar re-enables for a new prompt
- **AND** partial AI response remains visible in chat (marked as interrupted)

#### Scenario: Stop button visibility
- **WHEN** no process is running (idle or completed)
- **THEN** the Stop button is hidden
- **AND** only the input bar and Approve button are visible

### Requirement: Cancel API endpoint for follow-up prompts
The system SHALL provide a `POST /runs/:runId/nodes/:nodeId/cancel-prompt` endpoint that kills any active `chatPtyManager` session for the given node without changing the node state. This is distinct from cancelling the entire run — it only cancels the current follow-up prompt process.

#### Scenario: Cancel prompt API
- **WHEN** `POST /runs/:runId/nodes/:nodeId/cancel-prompt` is called
- **AND** a chat PTY session exists for the node
- **THEN** the session is killed via `chatPtyManager.killChat()`
- **AND** the node stays in PAUSED_FOR_REVIEW
- **AND** 200 OK is returned

#### Scenario: Cancel prompt with no active session
- **WHEN** `POST /runs/:runId/nodes/:nodeId/cancel-prompt` is called
- **AND** no chat PTY session exists
- **THEN** 200 OK is returned (no-op)

### Requirement: Edit last sent message
The system SHALL allow users to edit their last sent message before the AI response is complete. When the user presses Escape or clicks an Edit button during streaming, the system SHALL cancel the running process, remove the user's last message from the chat, and populate the input bar with the original message text for editing.

#### Scenario: Edit last message during streaming
- **WHEN** the AI is streaming a response to the user's last message
- **AND** the user presses Escape or clicks Edit on their last message
- **THEN** the running process is cancelled
- **AND** the user's last message is removed from the chat display
- **AND** the AI's partial response is removed
- **AND** the input bar is populated with the original message text
- **AND** the input bar is focused for editing

#### Scenario: Edit after completion
- **WHEN** the AI response has completed (chat:complete received)
- **AND** the user clicks Edit on their last message
- **THEN** the user's message and AI response remain visible
- **AND** the input bar is populated with the original message text (ready to resend as new prompt)

### Requirement: Keyboard shortcut for cancel
The system SHALL support `Ctrl+C` (or `Cmd+C` on macOS when input is not focused) as a keyboard shortcut to cancel the currently running prompt. This mirrors the familiar terminal cancel pattern.

#### Scenario: Ctrl+C cancels running prompt
- **WHEN** the chat panel is visible
- **AND** a prompt process is running
- **AND** the user presses Ctrl+C (with input not focused, to avoid conflicting with copy)
- **THEN** the running process is cancelled
- **AND** the same behavior as clicking Stop applies
