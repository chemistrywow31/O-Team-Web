# Coding Conventions

**Analysis Date:** 2026-03-23

## Naming Patterns

**Files:**
- TypeScript files: lowercase with hyphens (`team-service.ts`, `workflow-runner.ts`)
- React components: PascalCase (`TeamLibraryPanel.tsx`, `AgentNode.tsx`)
- Test files: `.test.ts` or `.spec.ts` suffix (e.g., `team-service.test.ts`)
- API route files: lowercase with hyphens (`teams-routes.ts`, `runs-routes.ts`)
- Store files (Zustand): suffix with `Store` (e.g., `teamStore.ts`, `runStore.ts`)
- Index files: `index.ts` for barrel exports within directories

**Functions & Methods:**
- camelCase for all functions and methods
- Async functions: camelCase, explicit `async` keyword (e.g., `async startRun()`, `async fetchTeams()`)
- Event handlers: `handle` + PascalCase (e.g., `handleNodeStateUpdate()`, `handleRunComplete()`)
- Socket.IO event names: lowercase with colons (e.g., `run:node:state`, `pty:output`)

**Variables & Constants:**
- camelCase for local variables and properties
- UPPER_SNAKE_CASE for module-level constants only if they represent true constants (e.g., `UPLOAD_MAX_MB`, `DEFAULT_TIMEOUT_SECONDS`)
- Database field names: camelCase in TypeScript interfaces, matching MongoDB schema
- Configuration objects: camelCase properties

**Types & Interfaces:**
- PascalCase for all interface and type names (e.g., `Team`, `Workflow`, `RunNode`, `ErrorResponse`)
- Generic type parameters: Single uppercase letter or PascalCase (e.g., `T`, `Storage<T>`)
- Union types: PascalCase with pipes (`NodeState = 'PENDING' | 'RUNNING' | 'COMPLETE'`)
- Prefix discriminator types with `on` or state name (e.g., `NodeState`, `RunState`)

**Database/API Identifiers:**
- `slug`: kebab-case (e.g., `"team-name"`, `"my-workflow"`) — used for URLs and human-readable identifiers
- IDs: `_id` (MongoDB ObjectId as string), `id` (nanoid for canvas nodes)
- Timestamps: `createdAt`, `updatedAt` (standard camelCase Date fields)

**API Endpoints:**
- Base URL pattern: `/api/v1/{resource}/{id}/{action}`
- Resource names: lowercase plural (e.g., `/teams`, `/workflows`, `/runs`)
- Query parameters: camelCase
- Request body fields: camelCase
- Response envelope: Top-level singular resource or array (e.g., `{ team: ... }`, `{ teams: [...] }`)

## Code Style

**Formatting:**
- Tool: Prettier 3.x
- Print width: 100 (default)
- Indent: 2 spaces
- Quotes: double quotes for strings
- Trailing comma: ES5
- Semicolons: required
- No trailing whitespace

**Linting:**
- Tool: ESLint 9.x
- Language: TypeScript
- Parser: `@typescript-eslint/parser`
- Config location: `.eslintrc.json` (project root)

**Key ESLint Rules (enforced):**
- `no-unused-vars`: Require explicit disabling of unused parameters with `_` prefix
- `no-console`: Error (except in specific log utilities)
- `@typescript-eslint/no-explicit-any`: Error
- `@typescript-eslint/explicit-function-return-types`: Warn (required for public APIs)
- `@typescript-eslint/no-floating-promises`: Error

**Prettier Configuration:**
```json
{
  "printWidth": 100,
  "tabWidth": 2,
  "useTabs": false,
  "semi": true,
  "singleQuote": false,
  "trailingComma": "es5",
  "bracketSpacing": true,
  "arrowParens": "always"
}
```

## Import Organization

**Order:**
1. Node.js built-ins (`fs`, `path`, `http`, etc.)
2. Third-party packages (`express`, `mongoose`, `react`, etc.)
3. Absolute imports (using `@/` alias when available)
4. Relative imports (`../`, `./`)
5. Types and interfaces (grouped at end with `import type`)

**Path Aliases:**
- `@shared/*` → `packages/shared/src/`
- `@/api/*` → `packages/server/src/api/`
- `@/services/*` → `packages/server/src/services/`
- `@/models/*` → `packages/server/src/models/`
- `@/runner/*` → `packages/server/src/runner/`
- `@/components/*` → `packages/client/src/components/`
- `@/stores/*` → `packages/client/src/stores/`
- `@/pages/*` → `packages/client/src/pages/`

**Import grouping pattern:**
```typescript
// Built-ins
import fs from 'fs';
import path from 'path';

// Third-party
import express from 'express';
import { create } from 'zustand';

// Project imports
import { Team } from '@shared/types';
import { TeamService } from '@/services/team-service';
import { TeamModel } from '@/models/team-model';

// Types only
import type { Request, Response } from 'express';
```

## Error Handling

**Patterns:**
- Always wrap bare errors with context: `new Error(\`Failed to fetch team: ${error.message}\`)`
- Use typed error responses in API handlers (see ErrorResponse interface in spec)
- Error codes: UPPER_SNAKE_CASE (e.g., `TEAM_NOT_FOUND`, `INVALID_ZIP`, `WORKFLOW_HAS_ACTIVE_RUN`)
- Never swallow errors — always log or return to caller
- API endpoints return structured error responses with `error` code and `message` fields

**Backend error pattern:**
```typescript
try {
  // operation
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  logger.error('Operation failed', { context: 'value', originalError: message });
  throw new Error(`Operation failed: ${message}`);
}
```

**API error pattern:**
```typescript
res.status(400).json({
  error: 'INVALID_INPUT',
  message: 'The provided input was invalid',
  details: validationErrors,
});
```

## Logging

**Framework:** winston 3.x (backend only)

**Patterns:**
- Create a logger instance per module: `const logger = createLogger('module-name');`
- Log levels: `error`, `warn`, `info`, `debug`
- Include context object in logs for traceability: `logger.error('message', { userId, teamId, error });`
- Never log sensitive data (API keys, passwords, tokens)
- Structured logging: use objects not string concatenation

**Backend logging pattern:**
```typescript
import { createLogger } from './logger';

const logger = createLogger('team-service');

async function getTeam(teamId: string): Promise<Team> {
  logger.debug('Fetching team', { teamId });
  try {
    const team = await TeamModel.findById(teamId);
    logger.info('Team fetched successfully', { teamId });
    return team;
  } catch (error) {
    logger.error('Failed to fetch team', { teamId, error });
    throw error;
  }
}
```

**Frontend logging:** Use `console.log` with structured format only during development. Console usage in production code is an auto-fixable violation.

## Comments

**When to Comment:**
- Complex algorithms that are not immediately clear from code
- Non-obvious business logic or edge cases
- Integration points with external systems
- Workarounds or temporary solutions (always mark with `// TODO:` or `// FIXME:`)

**What NOT to comment:**
- Self-explanatory code (good naming is better than comments)
- Obviously wrong or outdated comments
- Commented-out code (use version control instead)

**Comment Style:**
- Single-line: `// comment`
- Multi-line: Use `/** ... */` for JSDoc blocks only
- Inline: Explain the "why", not the "what"

## JSDoc/TSDoc

**Usage:**
- Required for all public functions and classes
- Required for all exported interfaces and types
- Optional for private functions
- Use `@param`, `@returns`, `@throws` tags

**Pattern:**
```typescript
/**
 * Fetches a team by its slug.
 * @param slug - The team's kebab-case slug
 * @returns The Team document or null if not found
 * @throws Error if database query fails
 */
export async function getTeamBySlug(slug: string): Promise<Team | null> {
  // implementation
}
```

## Function Design

**Size:**
- Keep functions under 50 lines of code
- Files: Keep under 800 lines (split into multiple files if needed)
- Async functions: Allow slight flexibility for I/O chains, but refactor if exceeds 100 lines

**Parameters:**
- Maximum 3 positional parameters (use object destructuring for more)
- Name parameters clearly
- Type all parameters explicitly

**Return Values:**
- Always declare explicit return type (e.g., `Promise<void>`, `Team | null`)
- Use union types for optional returns (e.g., `Team | null` not `Team?`)
- Async functions always return `Promise<T>`

**Pattern:**
```typescript
// Good: Clear parameters, explicit return type
async function createWorkflow(
  input: { name: string; description?: string; nodes: WorkflowNode[] },
): Promise<Workflow> {
  // implementation
}

// Avoid: Too many parameters
async function createWorkflow(name: string, desc: string, nodes: WorkflowNode[], isTemplate: boolean) {
  // implementation
}
```

## Module Design

**Exports:**
- One default export per file (preferred for classes/functions)
- Named exports for utilities and constants
- Use barrel files (`index.ts`) to group related exports

**Barrel Files:**
```typescript
// src/services/index.ts
export { TeamService } from './team-service';
export { WorkflowService } from './workflow-service';
export { RunService } from './run-service';
export type { ITeamService } from './team-service';
```

**Module Structure:**
- Each module (service, model, route) in its own file
- Keep related functionality together
- Separate concerns: API routing, business logic, data access

**Pattern:**
```typescript
// src/services/team-service.ts
export class TeamService {
  async getTeam(id: string): Promise<Team> { ... }
  async createTeam(input: CreateTeamInput): Promise<Team> { ... }
  async updateTeam(id: string, input: UpdateTeamInput): Promise<Team> { ... }
}
```

## TypeScript-Specific Patterns

**Type Strictness:**
- Enable `strict: true` in `tsconfig.json`
- No `any` types (use `unknown` and narrow instead)
- Explicit return types on all public functions

**Generics:**
- Use for reusable data structures and utilities
- Name type parameters clearly (e.g., `Document<T>` not `T<G>`)

**Enums vs Union Types:**
- Prefer union types for small sets (`'PENDING' | 'RUNNING'`)
- Use enums only when behavior differs per value
- Discriminated unions for complex state: `type Action = { type: 'RUN' } | { type: 'PAUSE' }`

**Casting:**
- Minimize type assertions (`as`)
- Use type guards instead of assertions where possible
- If assertion needed, comment why

## React-Specific Conventions

**Component Structure:**
- Functional components only (no class components)
- Props interface exported separately
- Hooks called at top level only

**Hook Naming:**
- Start with `use` for custom hooks (e.g., `useRunSocket`, `useTeamUpload`)
- Return objects for multiple values

**Props:**
```typescript
interface AgentNodeProps {
  data: {
    teamSlug: string;
    label: string;
    state?: NodeState;
  };
  selected: boolean;
}

export function AgentNode({ data, selected }: AgentNodeProps): JSX.Element {
  // component
}
```

**Event Handlers:**
- Type event parameters explicitly
- Use `React.FC` sparingly; prefer function syntax

---

*Convention analysis: 2026-03-23*
