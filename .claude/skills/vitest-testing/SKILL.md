---
name: vitest-testing
description: Vitest 3.x testing patterns for O-Team monorepo with ESLint 9.x and Prettier 3.x
metadata:
  author: o-team
  version: "1.0"
  stack: "Vitest 3.x, ESLint 9.x, Prettier 3.x"
---

# Vitest Testing Skill

Testing and code quality patterns for O-Team monorepo.

## Stack Versions

- Vitest 3.x — Unit and integration testing
- ESLint 9.x — Code linting
- Prettier 3.x — Code formatting

## Test Commands

```bash
npm test              # vitest run --workspace (all packages)
npm run test:watch    # vitest --workspace (watch mode)
npm run lint          # eslint packages/*/src --ext .ts,.tsx
npm run format        # prettier --write packages/*/src
```

## Test Structure

Tests co-located with source files or in `__tests__/` directories:

```
packages/server/src/
├── api/
│   ├── teams.router.ts
│   └── __tests__/
│       └── teams.router.test.ts
├── services/
│   ├── team.service.ts
│   └── __tests__/
│       └── team.service.test.ts
└── runner/
    ├── workflow-runner.ts
    └── __tests__/
        └── workflow-runner.test.ts

packages/client/src/
├── components/
│   ├── AgentNode.tsx
│   └── __tests__/
│       └── AgentNode.test.tsx
└── stores/
    ├── runStore.ts
    └── __tests__/
        └── runStore.test.ts
```

## Coverage Requirements

Per project TDD enforcement rules:
- Branch coverage: 80%+
- Function coverage: 80%+
- Line coverage: 80%+
- Statement coverage: 80%+

Phase A target: 60%+ (as specified in spec success criteria).

## Test Categories by Code Type

| Code Type | Test Type | Example |
|-----------|-----------|---------|
| Public functions | Unit tests | Service methods, utility functions |
| API endpoints | Integration tests | Express route handlers with supertest |
| React components | Component tests | Render, interaction, state changes |
| Zustand stores | Unit tests | Store actions and state transitions |
| WorkflowRunner | Integration tests | State machine transitions, PTY mocking |
| Socket.IO events | Integration tests | Event emission and handling |

## Mocking Patterns

### MongoDB/Mongoose

Mock Mongoose models for unit tests:

```typescript
vi.mock('../models/team.model', () => ({
  Team: {
    find: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
}));
```

### node-pty

Mock PTY for runner tests:

```typescript
vi.mock('node-pty', () => ({
  spawn: vi.fn(() => ({
    onData: vi.fn(),
    onExit: vi.fn(),
    write: vi.fn(),
    kill: vi.fn(),
    pid: 12345,
  })),
}));
```

### Socket.IO

Mock Socket.IO server for event tests:

```typescript
const mockIo = {
  to: vi.fn().mockReturnThis(),
  emit: vi.fn(),
};
```

### File System

Mock fs for file operations:

```typescript
vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  readdir: vi.fn(),
  stat: vi.fn(),
  unlink: vi.fn(),
}));
```

## Edge Cases to Cover

- ZIP upload: invalid ZIP, missing CLAUDE.md, path traversal, ZIP bomb (>5000 entries)
- Run state machine: all valid transitions + invalid transition attempts
- PTY: exit code 0 vs non-0, timeout, SIGTERM handling
- Socket.IO: disconnect/reconnect, room join/leave
- Workspace files: path traversal, large files, binary files, missing files
- Chat mode: message length limits, /approve shortcut

## Anti-Patterns

- Never use real MongoDB in unit tests — mock Mongoose models
- Never spawn real PTY processes in tests — mock node-pty
- Never make real network calls — mock all external dependencies
- Never share mutable state between tests — each test sets up its own fixtures
- Never skip edge case tests for security-critical paths (path traversal, ZIP validation)
