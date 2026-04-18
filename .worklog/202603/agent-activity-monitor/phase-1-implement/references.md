# References

## Internal Files Consulted

- `packages/shared/src/types/events.ts` — Existing event type definitions; extended with `AgentActivityEvent`
- `packages/shared/src/index.ts` — Shared type exports; added `AgentActivityEvent`
- `packages/server/src/runner/json-stream-parser.ts` — Existing parser for stream-json lines; added `parseAgentEvent` static method and `ParsedAgentEvent` interface
- `packages/server/src/socket/run-events.ts` — Socket.IO emitters; added `emitAgentActivity`
- `packages/server/src/runner/workflow-runner.ts` — Main execution runner; added `agentRegistry`, `handleAgentEvent`, `handleAgentEventWithRegistry` private methods
- `packages/client/src/hooks/useRunSocket.ts` — Socket bridge hook; added `run:node:agent-activity` listener
- `packages/client/src/hooks/useChat.ts` — Chat state hook; added `ActiveAgent` type, `activeAgents` state, `agent:activity` CustomEvent listener
- `packages/client/src/components/chat/ActivityMonitor.tsx` — Activity display component; rewritten to support agent cards
- `packages/client/src/components/chat/ActivityMonitor.module.css` — Styling; rewritten with agent card styles
- `packages/client/src/components/chat/ChatTab.tsx` — Chat view; updated to pass `activeAgents`

## Specification

- Task description provided by user in this conversation (agent lifecycle events from stream-json)
