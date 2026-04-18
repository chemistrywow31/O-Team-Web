# References

## Design Specification
- `/Users/wow/wrk/side_proj/O-Team/openspec/specs/chat-input-control/spec.md` — Requirements: cancel prompt, edit last message, keyboard shortcuts, stop button visibility

## Existing Code Patterns Consulted
- `/Users/wow/wrk/side_proj/O-Team/packages/server/src/api/chat.router.ts` — Chat router pattern for new endpoint structure and error handling
- `/Users/wow/wrk/side_proj/O-Team/packages/server/src/__tests__/chat.router.test.ts` — Existing test patterns for router tests with supertest
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/lib/chat-api.ts` — API client pattern using apiPost
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/hooks/useChat.ts` — Hook structure, ChatMessage interface, event listeners
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/hooks/useChat.test.ts` — Hook test patterns with renderHook and CustomEvent
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/components/chat/ChatInput.tsx` — ChatInput component before modification
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/components/chat/ChatTab.tsx` — ChatTab before modification
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/components/chat/ChatBubble.tsx` — ChatBubble before modification
- `/Users/wow/wrk/side_proj/O-Team/packages/server/src/runner/chat-pty-manager.ts` — Confirmed `hasSession(runId, nodeId)` and `killChat(runId, nodeId)` API signatures and singleton export
- `/Users/wow/wrk/side_proj/O-Team/packages/client/src/i18n/en.json` and `zh-TW.json` — i18n file structure
