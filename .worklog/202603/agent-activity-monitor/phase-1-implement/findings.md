# Findings

## Stream Event Structure

Three distinct event patterns in the claude stream-json output:

1. `type: "assistant"` with `content[].type === "tool_use" && name === "Agent"` — agent spawn with name, description, subagent_type
2. `type: "system", subtype: "task_started"` — links toolUseId to taskId; arrives after the assistant event
3. `type: "system", subtype: "task_progress"` — ongoing activity with description, last_tool_name, usage string
4. `type: "system", subtype: "task_notification"` — completion event with summary

## Correlation Challenge

The agent name is in the assistant event (toolUseId), but subsequent system events use taskId. The task_started event bridges them by providing both taskId and tool_use_id. Required a registry Map to maintain the correlation.

## Usage String Format

The `usage` field in task_progress is a Python dict string format: `{'total_tokens': 22629, 'tool_uses': 5, 'duration_ms': 30000}`. Regex `total_tokens['":]?\s*['":]?\s*(\d+)` handles both Python dict and JSON formats.

## parseLine vs parseAgentEvent Separation

`parseLine` returns null for system events. Rather than modifying its return type (breaking change), a new static method `parseAgentEvent` was added. The caller (`startNode.onLine`) calls both — `parseLine` for chat messages, `parseAgentEvent` for agent tracking.

## followUpPrompt Local Registry

The `followUpPrompt` method creates a local `followUpAgentRegistry` Map outside the `onLine` callback (not inside, to persist across lines). This is independent from `this.agentRegistry` since follow-up sessions are isolated.

## Pre-existing Test Failures

The working-tree `workflow-runner.ts` has a `start()` method that checks for a `prompt` field in snapshot config, pausing when absent. The test's `createSnapshotNode` doesn't include a prompt, so `startNode()` is never called. These 15 failures are pre-existing and unrelated to this task.

## ActivityMonitor Display Logic

When both tools and agents are active, agent cards take priority (tools are hidden). This avoids visual noise when subagents are running since tool activity at the main level is less relevant.
