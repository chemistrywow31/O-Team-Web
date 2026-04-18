---
phase: 08-chat-mode
plan: 02
subsystem: api
tags: [chat, workflow-runner, rest-api, lifecycle, state-machine]

# Dependency graph
requires:
  - phase: 08-chat-mode
    plan: 01
    provides: ChatPtyManager, ChatContextGenerator, emitChatOutput, emitChatReady
  - phase: 05-multi-node-pipeline
    provides: WorkflowRunner state machine, approveNode, rerunNode, cancel
provides:
  - WorkflowRunner chat lifecycle integration (startChatForNode, killChatIfActive, handleChatExit, sendChat)
  - POST /api/v1/runs/:runId/nodes/:nodeId/chat endpoint
affects:
  - packages/server/src/runner/workflow-runner.ts
  - packages/server/src/api/index.ts

# Tech stack
added: []
patterns:
  - chatRouter with mergeParams:true mounted on /runs (same pattern as workspaceRouter)
  - /approve command detection via trimmed case-sensitive string match
  - try/catch in startChatForNode prevents chat spawn failures from crashing node state machine

# Key files
created:
  - packages/server/src/api/chat.router.ts
  - packages/server/src/__tests__/chat.router.test.ts
modified:
  - packages/server/src/runner/workflow-runner.ts
  - packages/server/src/__tests__/workflow-runner.test.ts
  - packages/server/src/api/index.ts

# Decisions
key-decisions:
  - Chat spawn errors are silently caught (logged) rather than throwing, to keep node in PAUSED_FOR_REVIEW state even if chat fails to start
  - killChatIfActive always calls cleanupChatContext even if no active session (context file may exist from a self-exited chatPty)
  - /approve command is case-sensitive and whitespace-trimmed per spec
  - handleValidationErrors and handleServiceError helpers duplicated from runs.router.ts (small utilities, not worth shared extraction)

# Metrics
duration: 6min
completed: "2026-03-24"
---

# Phase 08 Plan 02: Chat Lifecycle + REST API Summary

WorkflowRunner wired with chat PTY lifecycle (spawn on PAUSED_FOR_REVIEW, kill on approve/rerun/cancel, cleanup on self-exit) plus POST /chat endpoint routing messages to chatPty or triggering approve.

## What Was Done

### Task 1: WorkflowRunner Chat Lifecycle Hooks
- Added `sendChat()` public method routing messages to chatPtyManager or throwing CHAT_NOT_ACTIVE
- Added `startChatForNode()` private method: generates .chat-context-{nodeId}.md, spawns chatPty, emits chat:ready
- Added `killChatIfActive()` private method: kills chatPty session and cleans up context file
- Added `handleChatExit()` private method: cleans up context on chatPty self-exit without changing node state
- Modified `handleNodeExit`: auto-spawns chatPty when node enters PAUSED_FOR_REVIEW
- Modified `approveNode`: kills chatPty and cleans context before transitioning to COMPLETE
- Modified `rerunNode`: kills chatPty and cleans context before resetting and restarting
- Modified `cancel`: kills chatPty for all PAUSED_FOR_REVIEW nodes before cancelling run
- Added 9 new tests (36 total passing)
- Commit: 2e2e88e

### Task 2: Chat REST API Route + Server Mount
- Created `chatRouter` with `mergeParams: true` mounted on `/runs`
- POST `/:runId/nodes/:nodeId/chat` endpoint with express-validator validation
- Message validation: non-empty, max 10000 characters
- `/approve` command detection (case-sensitive, whitespace-trimmed)
- Proper error responses: RUN_NOT_FOUND (404), NODE_NOT_FOUND (404), NODE_NOT_PAUSED (400), CHAT_NOT_ACTIVE (400), VALIDATION_ERROR (400)
- Mounted chatRouter in api/index.ts
- Added 11 tests (all passing)
- Commit: f1a816d

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None - all functionality is fully wired to real implementations from Plan 01.

## Self-Check: PASSED

- All 5 key files verified present on disk
- Both commits (2e2e88e, f1a816d) verified in git history
- 47 tests passing (36 workflow-runner + 11 chat.router)
