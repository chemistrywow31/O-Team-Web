# Decisions

## D1: Separate parseAgentEvent from parseLine

Decision: Add `parseAgentEvent` as a new static method on `JsonStreamParser` rather than modifying `parseLine`.

Rationale: `parseLine` has a well-defined return type (`ChatStreamMessage | ChatStreamMessage[] | ChatCompleteMessage | null`). Adding agent events to the return union would require updates to all callers and increase cognitive load. A separate method keeps concerns separated — chat messages vs agent tracking.

Alternatives considered:
- Modify `parseLine` return type — rejected (breaking change, complex union)
- Return a discriminated union from `parseLine` — rejected (over-engineering for this use case)

Evidence: findings.md D1 (parseLine vs parseAgentEvent separation)

## D2: Class-level agentRegistry with clear() in start()

Decision: Add `agentRegistry` as a class-level Map on `WorkflowRunner`, cleared in `start()`.

Rationale: The runner is a singleton (`workflowRunner` export). The registry needs to persist across the `onLine` calls for the same node (many lines per node). Clearing at `start()` prevents cross-run contamination.

Alternatives considered:
- Local map per `startNode` invocation — rejected (closure would need to be passed to helper methods)
- Map per run stored externally — rejected (unnecessary complexity)

Evidence: findings.md (correlation challenge)

## D3: followUpPrompt uses local registry outside onLine callback

Decision: Declare `followUpAgentRegistry` outside the `onLine` callback closure (but inside `followUpPrompt` scope).

Rationale: If declared inside `onLine`, a new Map would be created for each line, destroying accumulated state. The local variable persists for the duration of the follow-up session.

Evidence: findings.md (followUpPrompt local registry)

## D4: Agent cards hide tool chips when agents active

Decision: In `ActivityMonitor`, hide tool chips (`activeTools`) when `activeAgents.length > 0`.

Rationale: When subagents are running, the main agent's tool calls are less meaningful to the user. Showing both would create visual noise. The spec states "Direct tool activity (from main agent, not subagents)" — implying this distinction.

Evidence: Task description: "Direct tool activity (from main agent, not subagents)"

## D5: CustomEvent bridge pattern for agent:activity

Decision: Use the same CustomEvent pattern as `chat:message`, `chat:complete`, and `workspace:change` — Socket.IO event → `useRunSocket` listener → `window.dispatchEvent(CustomEvent)` → hook listener.

Rationale: Consistent with existing architecture. Decouples socket state from hook state. Avoids prop drilling or store pollution for transient activity data.

Evidence: references.md (existing CustomEvent patterns in useRunSocket.ts)
