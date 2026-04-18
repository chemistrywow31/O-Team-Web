# Phase 8: Chat Mode - Context

**Gathered:** 2026-03-24
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-8-chat-mode)

<domain>
## Phase Boundary

Phase 8 adds interactive chat during PAUSED_FOR_REVIEW: backend spawns a chat CLI PTY with auto-generated context (.chat-context-{nodeId}.md), streams structured messages via Socket.IO with source:'chat', frontend displays a message-bubble chat UI (not terminal) in a Chat tab, user can send messages and approve via the chat interface. Cleanup removes temp context files when chat ends.

</domain>

<decisions>
## Implementation Decisions

### Backend - Chat PTY
- Spawn chatPty when node enters PAUSED_FOR_REVIEW (on demand, not automatic)
- Same command as node config, cwd = workspace directory
- Auto-generate {workspace}/.chat-context-{nodeId}.md before spawn
- chatPty output streams to same Socket.IO room with source: 'chat'
- POST /runs/:runId/nodes/:nodeId/chat writes message to chatPty.write()
- message "/approve" triggers approveNode() + chatPty termination

### Backend - Context Generation
- .chat-context-{nodeId}.md contains: node label/team/status, last 5000 chars of clean.log, workspace tree (3 levels), instructions
- File deleted after chat ends (approve, rerun, cancel, or self-exit)

### Backend - Chat API
- POST /runs/:runId/nodes/:nodeId/chat — Body: { message: string }, Response: { sent: true }
- Validation: message non-empty, max 10000 chars
- Error: CHAT_NOT_ACTIVE when no chatPty exists

### Frontend - Chat UI
- Message-bubble interface (NOT terminal), Graffiti visual style
- User messages: right-aligned, AI responses: left-aligned with streaming
- Approve button and quick actions in Chat tab
- Chat tab only visible when node is PAUSED_FOR_REVIEW
- Input: textarea with Enter to send, Shift+Enter for newline

### Chat Lifecycle
- Start: user opens chat or sends first message during PAUSED_FOR_REVIEW
- End: approve (kills chatPty + cleanup), rerun, cancel, or chatPty self-exit (SIGTERM→SIGKILL)
- Crash: chatPty cannot be recovered (PTY lost), user can re-open chat

### Claude's Discretion
- Chat message parsing strategy (simple line-based vs structured)
- Streaming indicator animation
- Chat history persistence (in-memory only for v1)
- Auto-scroll behavior

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs
- `openspec/changes/phase-8-chat-mode/proposal.md`
- `openspec/changes/phase-8-chat-mode/design.md`
- `openspec/changes/phase-8-chat-mode/specs/chat-pty/spec.md`
- `openspec/changes/phase-8-chat-mode/specs/chat-api/spec.md`
- `openspec/changes/phase-8-chat-mode/specs/chat-ui/spec.md`
- `openspec/changes/phase-8-chat-mode/specs/chat-lifecycle/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 7.4 (Chat Mode), context.md generation spec

### Phase 4-5 Implementation (Extend)
- `packages/server/src/runner/pty-manager.ts` — Add chatPty support
- `packages/server/src/runner/workflow-runner.ts` — Add sendChat method
- `packages/server/src/api/runs.router.ts` — Add POST /chat endpoint
- `packages/client/src/components/execution/ExecutionPanel.tsx` — Add Chat tab
- `packages/client/src/hooks/useRunSocket.ts` — Handle source:'chat' events

</canonical_refs>

<deferred>
## Deferred Ideas

- Chat history persistence to database (v2)
- Multi-turn conversation memory
- Chat templates / quick replies

</deferred>

---

*Phase: 08-chat-mode*
*Context gathered: 2026-03-24 via OpenSpec artifacts*
