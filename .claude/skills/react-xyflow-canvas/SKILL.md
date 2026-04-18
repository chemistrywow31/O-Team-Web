---
name: react-xyflow-canvas
description: "@xyflow/react 12.x drag-drop canvas with custom AgentNode/AgentEdge for O-Team workflow builder"
metadata:
  author: o-team
  version: "1.0"
  stack: "@xyflow/react 12.x, React 18.x"
---

# React XYFlow Canvas Skill

Drag-drop workflow canvas patterns for O-Team.

## Stack Versions

- @xyflow/react 12.x — Node graph canvas
- React 18.x — UI framework

## Canvas Modes

### Builder Mode (no activeRun)

- Teams draggable from Library panel → Canvas
- Nodes connectable via handles
- Click node → Config panel slides in from right
- Save, Save as Template, Run buttons in toolbar

### Execution Mode (activeRun exists)

- Canvas read-only
- Nodes display real-time execution state with visual feedback
- Execution Panel at bottom (40vh, resizable)

## Custom Node Types

```typescript
const nodeTypes = {
  agentNode: AgentNode,
};

interface AgentNodeProps {
  data: {
    teamSlug: string;
    label: string;
    state?: NodeState;      // Only in execution mode
    autoProceed: boolean;
  };
  selected: boolean;
}
```

### Node Visual State Mapping

```typescript
const stateStyles: Record<NodeState, CSSProperties> = {
  PENDING:           { borderColor: '#444' },
  RUNNING:           { borderColor: '#C8FF00', animation: 'jitter 150ms infinite' },
  CHECKING:          { borderColor: '#FF6B00' },
  PAUSED_FOR_REVIEW: { borderColor: '#FF2D78', animation: 'pulse 1s infinite' },
  COMPLETE:          { borderColor: '#00E5FF' },
  ERROR:             { borderColor: '#FF2D78', opacity: 0.8 },
  SKIPPED:           { borderColor: '#444', opacity: 0.4 },
};
```

### Asset Slot System (Phase D+)

```typescript
interface NodeAssetSlots {
  background?: string;   // Node background texture SVG/PNG URL
  badge?: string;        // Top-left stamp/sticker URL
  accent?: string;       // Bottom-right spray texture URL
}
```

Phase A-C: all slots empty, pure CSS visuals.
Phase D+: ~11 pre-made assets (spray textures, stamps, stickers, torn border, tape overlay).

## Node Configuration

NodeConfigPanel (right side, 320px float overlay, slide-in):

```typescript
interface NodeConfig {
  command: string;              // CLI command to execute
  workingDir: string;           // Relative to workspace root
  readPaths: string[];          // Glob patterns for readable paths
  writePaths: string[];         // Glob patterns for writable paths
  autoProceed: boolean;         // Auto-continue after COMPLETE
  timeoutSeconds: number;       // Default 1800 (30 min)
  envOverrides: Record<string, string>;
}
```

## Interaction Patterns

| Action | Trigger | Behavior |
|--------|---------|----------|
| Add node | Drag Team Card from Library to Canvas | Create AgentNode with teamId |
| Connect nodes | Drag from node handle | Create Edge (React Flow default) |
| Open config | Click node | Config Panel slides in from right |
| Close config | Click canvas empty area | Config Panel slides out |
| Delete node | Select + Delete key | Node removed + toast "Deleted (3s undo)" |
| Undo delete | Click "Undo" in toast | Node restored |
| Run pipeline | Click Run button | Switch to Execution Mode |

## Component Structure

```
CanvasPage
├── BuilderMode (no activeRun)
│   ├── TeamLibraryPanel (left, 220px, resizable)
│   │   ├── TeamSearch
│   │   └── TeamCard[] (draggable)
│   ├── FlowCanvas (@xyflow/react)
│   │   ├── AgentNode[] (custom nodes)
│   │   └── AgentEdge[] (custom edges)
│   ├── NodeConfigPanel (right float, 320px, slide-in)
│   └── ToolBar (save, save as template, run button)
│
└── ExecutionMode (activeRun)
    ├── CanvasHeader (run state, cancel button)
    ├── FlowCanvas (read-only, nodes show execution state)
    └── ExecutionPanel (bottom, 40vh, resizable)
        ├── TabBar: Terminal | Preview | Chat
        ├── TerminalTab (xterm.js, always visible)
        ├── PreviewTab (FileTree + FilePreview, shown when output exists)
        └── ChatTab (ChatInput + ChatOutput, shown when PAUSED)
```

## Anti-Patterns

- Never allow canvas editing during execution mode
- Never skip the 3s undo toast on node deletion
- Never hard-code node positions — let React Flow handle layout
- Never connect nodes outside of Builder Mode
