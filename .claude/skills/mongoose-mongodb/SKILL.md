---
name: mongoose-mongodb
description: Mongoose 8.x ODM + MongoDB 7.x schema design, indexes, and query patterns for O-Team
metadata:
  author: o-team
  version: "1.0"
  stack: "Mongoose 8.x, MongoDB 7.x"
---

# Mongoose + MongoDB Skill

Database layer patterns for O-Team.

## Stack Versions

- MongoDB 7.x — Persistent storage
- Mongoose 8.x — ODM (Object Document Mapping)
- Connection: `mongodb://127.0.0.1:27017/oteam` (env: `MONGODB_URI`)

## Data Model

### Collections & Indexes

| Collection | Index | Purpose |
|------------|-------|---------|
| `teams` | `slug` (unique) | Fast lookup + prevent duplicates |
| `workflows` | `isTemplate` (sparse) | Filter template list |
| `runs` | `runId` (unique), `workflowId`, `state` | History query + state filtering |
| `runs` | `createdAt` (TTL optional) | Reserved for auto-cleanup |

### Team Schema

```typescript
interface Team {
  _id: string;
  name: string;                   // Display name from CLAUDE.md H1
  slug: string;                   // kebab-case, unique
  source: 'zip' | 'git' | 'local';
  sourceMeta: {
    originalName?: string;
    gitUrl?: string;
    localPath?: string;
  };
  fsPath: string;                 // Absolute path DATA_ROOT/teams/{slug}/
  claudeMdPreview: string;        // First 500 chars of CLAUDE.md
  agentCount: number;             // Count of .md files in .claude/agents/
  createdAt: Date;
  updatedAt: Date;
}
```

### Workflow Schema

```typescript
interface Workflow {
  _id: string;
  name: string;
  description: string;
  isTemplate: boolean;
  nodes: WorkflowNode[];          // Embedded array
  edges: WorkflowEdge[];          // Embedded array
  createdAt: Date;
  updatedAt: Date;
}

interface WorkflowNode {
  id: string;                     // nanoid, Canvas node ID
  teamId: string;
  teamSlug: string;               // Denormalized to reduce joins
  label: string;
  position: { x: number; y: number };
  config: {
    command: string;              // e.g. "claude --dangerously-skip-permissions"
    workingDir: string;
    readPaths: string[];
    writePaths: string[];
    autoProceed: boolean;
    timeoutSeconds: number;       // Default 1800 (30 min)
    envOverrides: Record<string, string>;
  };
}
```

### Run Schema

```typescript
interface Run {
  _id: string;
  runId: string;                  // YYYY-MM-DD-NNN, human-readable
  workflowId: string;
  workflowSnapshot: Workflow;     // Snapshot at execution time
  state: RunState;
  workspaceRoot: string;
  nodes: RunNode[];               // Embedded array, order = execution order
  currentNodeIndex: number;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
}

type RunState = 'PENDING' | 'RUNNING' | 'PAUSED' | 'COMPLETE' | 'ERROR' | 'CANCELLED';
type NodeState = 'PENDING' | 'RUNNING' | 'CHECKING' | 'PAUSED_FOR_REVIEW' | 'COMPLETE' | 'ERROR' | 'SKIPPED';
```

### Run ID Generation

```typescript
async function generateRunId(): Promise<string> {
  const date = new Date().toISOString().slice(0, 10);
  const count = await Run.countDocuments({
    runId: new RegExp(`^${date}-`)
  });
  const seq = String(count + 1).padStart(3, '0');
  return `${date}-${seq}`;  // e.g. 2026-03-23-001
}
```

## Schema Design Conventions

- **Embedded documents** for nodes/edges within workflows and runs (not references)
- **workflowSnapshot** in Run: prevents history corruption when workflow is modified
- **Denormalized fields** (teamSlug in WorkflowNode/RunNode): reduce joins for display
- **RunNode.log** embedded: rawLogPath, cleanLogPath, exitCode, timestamps

## Workspace Directory Structure

```
DATA_ROOT/
├── teams/{team-slug}/           — Extracted/cloned/symlinked folder
│   ├── CLAUDE.md
│   └── .claude/
├── runs/YYYY-MM-DD-NNN/
│   ├── workspace/               — Cross-node shared workspace
│   └── logs/
│       ├── {nodeId}.raw.log     — With ANSI escape codes
│       └── {nodeId}.clean.log   — strip-ansi plain text
└── templates/                   — JSON backup of template workflows
```

## Query Patterns

- Filter runs by state: `Run.find({ state: { $in: ['RUNNING', 'PAUSED'] } })`
- Paginated list: `Run.find().sort('-createdAt').skip(offset).limit(limit)`
- Template workflows: `Workflow.find({ isTemplate: true })`
- Crash recovery: `Run.find({ state: { $in: ['RUNNING', 'PAUSED'] } })`

## Anti-Patterns

- Never store API keys in any collection
- Never use string concatenation for queries — use Mongoose query builder
- Never skip the unique index on `slug` and `runId`
- Never reference teams by `_id` alone in nodes — always include `teamSlug` for display
