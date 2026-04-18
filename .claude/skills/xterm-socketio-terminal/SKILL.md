---
name: xterm-socketio-terminal
description: xterm.js 5.x browser terminal with Socket.IO streaming and reconnect catch-up for O-Team
metadata:
  author: o-team
  version: "1.0"
  stack: "xterm.js 5.x, Socket.IO 4.x (client)"
---

# xterm.js + Socket.IO Terminal Skill

Browser terminal integration for O-Team execution monitoring.

## Stack Versions

- xterm.js 5.x — Browser terminal emulator
- Socket.IO 4.x — Client-side real-time connection

## Terminal Configuration

```typescript
const terminal = new Terminal({
  theme: {
    background: '#0D0D0D',     // Asphalt
    foreground: '#E0E0E0',     // Off-White
    cursor: '#C8FF00',         // Acid Yellow-Green
  },
  fontFamily: 'JetBrains Mono, monospace',
  fontSize: 13,
  convertEol: true,
  disableStdin: true,          // Read-only; Chat uses separate Input component
  scrollback: 10000,
});
```

## Socket.IO Integration

### Room Subscription

```typescript
// Join run-level events
socket.emit('join', { room: `run:${runId}` });

// Join node-level PTY output (high frequency)
socket.emit('join', { room: `run:${runId}:node:${nodeId}` });
```

### PTY Output Handling

Route by `source` field to correct terminal instance:

```typescript
socket.on('pty:output', ({ data, source, nodeId }: PtyOutputEvent) => {
  if (source === 'chat') {
    chatTerminal.write(data);   // ChatTab xterm.js instance
  } else {
    terminal.write(data);       // TerminalTab xterm.js instance
  }
});
```

### Reconnect Catch-Up

On reconnect, fetch missed output via REST:

```typescript
async function catchUpLog(nodeId: string, offset: number) {
  const { content } = await api.getNodeLog(runId, nodeId, {
    type: 'raw',
    offset,
  });
  terminal.write(content);
}

socket.on('catchup:required', ({ nodeId, logOffset }) => {
  catchUpLog(nodeId, logOffset);
});
```

## Dual Terminal Instances

O-Team uses two separate xterm.js instances:

1. **TerminalTab** — Main execution output (`source: 'pty'`), always visible during execution
2. **ChatTab** — Chat mode output (`source: 'chat'`), visible only when node is PAUSED_FOR_REVIEW

Each has its own Terminal instance with the same theme configuration.

## Execution Panel Layout

```
ExecutionPanel (bottom, 40vh, resizable 20vh-70vh)
├── TabBar: [Terminal] [Preview] [Chat]
├── TerminalTab
│   └── xterm.js (read-only, 10000 scrollback)
├── PreviewTab
│   └── FileTree + FilePreview (visible when workspace has output)
└── ChatTab (visible when PAUSED_FOR_REVIEW)
    ├── xterm.js (chat output)
    └── ChatInput (text input + send button)
```

## State-Driven Tab Visibility

| Tab | Visible When |
|-----|-------------|
| Terminal | Always (during execution) |
| Preview | Workspace has output files |
| Chat | Current node is PAUSED_FOR_REVIEW |

## Anti-Patterns

- Never enable stdin on the main terminal — it's read-only display
- Never skip catch-up on reconnect — users will miss output
- Never use a single terminal instance for both PTY and chat output
- Never ignore the `source` field in `pty:output` events
- Never set scrollback below 10000 — long CLI outputs need history
