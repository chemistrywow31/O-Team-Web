---
name: zustand-state-management
description: Zustand 5.x client-side state management stores for O-Team React application
metadata:
  author: o-team
  version: "1.0"
  stack: "Zustand 5.x, React 18.x"
---

# Zustand State Management Skill

Client-side state patterns for O-Team.

## Stack Versions

- Zustand 5.x — Client state management
- React 18.x — UI framework

## Store Architecture

```
packages/client/src/stores/
├── teamStore.ts
├── workflowStore.ts
├── runStore.ts
└── uiStore.ts
```

## Store Definitions

### teamStore

```typescript
interface TeamStore {
  teams: Team[];
  selectedTeamId: string | null;
  fetchTeams: () => Promise<void>;
  uploadTeam: (form: FormData) => Promise<Team>;
  deleteTeam: (id: string) => Promise<void>;
  selectTeam: (id: string | null) => void;
}
```

### workflowStore

```typescript
interface WorkflowStore {
  currentWorkflow: Workflow | null;
  isDirty: boolean;
  loadWorkflow: (id: string) => Promise<void>;
  saveWorkflow: () => Promise<void>;
  updateNodes: (nodes: WorkflowNode[]) => void;
  updateEdges: (edges: WorkflowEdge[]) => void;
}
```

### runStore

```typescript
interface RunStore {
  activeRun: Run | null;
  runs: Run[];
  startRun: (workflowId: string) => Promise<Run>;
  approveNode: (runId: string, nodeId: string) => Promise<void>;
  rerunNode: (runId: string, nodeId: string) => Promise<void>;
  cancelRun: (runId: string) => Promise<void>;
  // Socket.IO event handlers (called by useRunSocket hook)
  handleNodeStateUpdate: (event: RunNodeStateEvent) => void;
  handleRunComplete: (event: RunCompleteEvent) => void;
}
```

### uiStore

```typescript
interface UIStore {
  selectedNodeId: string | null;
  executionPanelHeight: number;      // vh, default 40
  libraryPanelWidth: number;         // px, default 220
  activeTab: 'terminal' | 'preview' | 'chat';
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}
```

## Patterns

### Socket.IO → Store Bridge

Use a custom React hook to connect Socket.IO events to Zustand store actions:

```typescript
// hooks/useRunSocket.ts
function useRunSocket(runId: string) {
  const { handleNodeStateUpdate, handleRunComplete } = useRunStore();

  useEffect(() => {
    socket.emit('join', { room: `run:${runId}` });

    socket.on('run:node:state', handleNodeStateUpdate);
    socket.on('run:complete', handleRunComplete);

    return () => {
      socket.emit('leave', { room: `run:${runId}` });
      socket.off('run:node:state', handleNodeStateUpdate);
      socket.off('run:complete', handleRunComplete);
    };
  }, [runId]);
}
```

### Dirty State Tracking

Track unsaved workflow changes in `workflowStore.isDirty`. Set `true` on any `updateNodes`/`updateEdges` call, reset to `false` after `saveWorkflow()`.

### Toast System

```typescript
interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  action?: { label: string; onClick: () => void };
  autoDismiss: number | false;
}
```

Rules:
- Position: bottom-right, max 3 visible at once
- `success`: autoDismiss 3000ms
- `error`: autoDismiss: false (manual close)
- `info`/`warning`: autoDismiss 5000ms
- Socket disconnect: full-width top banner (not toast)

## Anti-Patterns

- Never put Socket.IO connection logic inside store — use a hook bridge
- Never mutate store state directly — always use Zustand set()
- Never store derived data — compute from source data in selectors
- Never skip isDirty tracking on workflow changes
