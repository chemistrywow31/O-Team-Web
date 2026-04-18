# Testing Patterns

**Analysis Date:** 2026-03-23

## Test Framework

**Runner:**
- Vitest 3.x (primary testing framework for all layers)
- Configuration: `vitest.config.ts` (project root)
- Language: TypeScript with full type support

**Assertion Library:**
- Vitest built-in assertions (compatible with Jest/Chai style)
- Recommended: Use `.toBe()`, `.toEqual()`, `.toThrow()` patterns

**Run Commands:**
```bash
npm run test                    # Run all tests once
npm run test:watch             # Watch mode during development
npm run test:coverage          # Generate coverage report
npm run test:ui                # Vitest UI dashboard
npm run lint                   # Run ESLint before test
```

**Coverage Requirements:**
- Minimum 80% on all four dimensions: branch, function, line, statement
- Coverage threshold enforced in CI/CD pipeline
- Coverage reports: `coverage/` directory (gitignored)

## Test File Organization

**Location:**
- Co-located with source files (same directory)
- Backend tests: `packages/server/src/**/*.test.ts`
- Frontend tests: `packages/client/src/**/*.test.ts`
- Shared/types tests: `packages/shared/src/**/*.test.ts`

**Naming:**
- Pattern: `{module}.test.ts` or `{module}.spec.ts`
- Examples:
  - `team-service.test.ts` (for `team-service.ts`)
  - `TeamCard.test.tsx` (for `TeamCard.tsx`)
  - `runStore.test.ts` (for `runStore.ts`)

**Directory Structure:**
```
packages/
├── server/src/
│   ├── services/
│   │   ├── team-service.ts
│   │   └── team-service.test.ts
│   ├── api/
│   │   ├── teams-routes.ts
│   │   └── teams-routes.test.ts
│   ├── models/
│   │   ├── team-model.ts
│   │   └── team-model.test.ts
│   └── runner/
│       ├── workflow-runner.ts
│       └── workflow-runner.test.ts
├── client/src/
│   ├── components/
│   │   ├── TeamCard.tsx
│   │   └── TeamCard.test.tsx
│   └── stores/
│       ├── teamStore.ts
│       └── teamStore.test.ts
└── shared/src/
    ├── types/
    │   └── index.ts
    └── __tests__/
        └── types.test.ts
```

## Test Structure

**Suite Organization:**
```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TeamService } from './team-service';
import { createMockTeam } from '../__fixtures__/team-fixtures';

describe('TeamService', () => {
  let service: TeamService;
  let mockDb: MockMongoose;

  beforeEach(() => {
    mockDb = createMockDatabase();
    service = new TeamService(mockDb);
  });

  afterEach(async () => {
    await mockDb.cleanup();
  });

  describe('getTeam', () => {
    it('returns team by id', async () => {
      const team = createMockTeam();
      await mockDb.insert('teams', team);

      const result = await service.getTeam(team._id);

      expect(result).toEqual(team);
    });

    it('returns null if team not found', async () => {
      const result = await service.getTeam('nonexistent');

      expect(result).toBeNull();
    });

    it('throws error on database failure', async () => {
      mockDb.simulateError(new Error('Connection timeout'));

      await expect(service.getTeam('any-id')).rejects.toThrow('Connection timeout');
    });
  });
});
```

**Patterns:**
- Use `describe()` to group related tests by function or module
- Use `it()` for individual test cases (descriptive names)
- `beforeEach()` / `afterEach()` for setup and teardown
- One assertion per test (preferred) or grouped related assertions
- Clear test names that describe the scenario: `"returns X when Y"`, `"throws error on Z"`

## Mocking

**Framework:** Vitest's built-in mocking (compatible with Jest)

**Patterns:**

### Database Mocking
```typescript
import { vi } from 'vitest';
import { TeamModel } from '@/models/team-model';

// Mock the entire module
vi.mock('@/models/team-model', () => ({
  TeamModel: {
    findById: vi.fn(),
    find: vi.fn(),
    create: vi.fn(),
  },
}));

// In test
it('calls database with correct parameters', async () => {
  const mockTeam = createMockTeam();
  vi.mocked(TeamModel.findById).mockResolvedValueOnce(mockTeam);

  const result = await service.getTeam(mockTeam._id);

  expect(TeamModel.findById).toHaveBeenCalledWith(mockTeam._id);
  expect(result).toEqual(mockTeam);
});
```

### API/HTTP Client Mocking
```typescript
import { vi } from 'vitest';
import axios from 'axios';

vi.mock('axios');
const mockedAxios = vi.mocked(axios);

it('calls API with correct endpoint', async () => {
  const mockResponse = { data: { success: true } };
  mockedAxios.post.mockResolvedValueOnce(mockResponse);

  const result = await apiClient.createTeam({ name: 'test' });

  expect(mockedAxios.post).toHaveBeenCalledWith('/api/v1/teams', expect.any(Object));
  expect(result).toEqual(mockResponse.data);
});
```

### File System Mocking
```typescript
import { vi } from 'vitest';
import * as fs from 'fs/promises';

vi.mock('fs/promises');
const mockedFs = vi.mocked(fs);

it('reads file from disk', async () => {
  mockedFs.readFile.mockResolvedValueOnce('file content');

  const content = await fileService.readFile('/path/to/file');

  expect(mockedFs.readFile).toHaveBeenCalledWith('/path/to/file', 'utf-8');
  expect(content).toBe('file content');
});
```

### Zustand Store Mocking (React)
```typescript
import { renderHook, act } from '@testing-library/react';
import { useTeamStore } from '@/stores/teamStore';

it('updates teams in store', () => {
  const { result } = renderHook(() => useTeamStore());

  act(() => {
    result.current.setTeams([mockTeam1, mockTeam2]);
  });

  expect(result.current.teams).toHaveLength(2);
  expect(result.current.teams[0]).toEqual(mockTeam1);
});
```

**What to Mock:**
- External APIs and HTTP clients
- Database operations (Mongoose models)
- File system operations
- Third-party services (Stripe, Auth0, etc.)
- Socket.IO events (in isolation tests)
- Date/time functions (`Date.now()`, `setTimeout()`)

**What NOT to Mock:**
- Internal functions (test behavior, not implementation)
- Helper utilities (test them directly)
- Core logic that is being tested
- TypeScript types/interfaces (they don't execute)

## Fixtures and Factories

**Test Data Location:**
- Backend: `packages/server/src/__fixtures__/`
- Frontend: `packages/client/src/__fixtures__/`
- Shared: `packages/shared/src/__fixtures__/`

**Factory Pattern:**
```typescript
// packages/server/src/__fixtures__/team-fixtures.ts
import { Team } from '@shared/types';

export function createMockTeam(overrides?: Partial<Team>): Team {
  return {
    _id: 'team-123',
    name: 'Test Team',
    slug: 'test-team',
    source: 'local',
    sourceMeta: {},
    fsPath: '/data/teams/test-team',
    claudeMdPreview: 'Test preview...',
    agentCount: 5,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function createMockTeams(count: number): Team[] {
  return Array.from({ length: count }, (_, i) =>
    createMockTeam({ _id: `team-${i}`, name: `Team ${i}` })
  );
}
```

**Using Fixtures:**
```typescript
import { createMockTeam } from '../__fixtures__/team-fixtures';

it('filters teams by source', () => {
  const localTeam = createMockTeam({ source: 'local' });
  const gitTeam = createMockTeam({ source: 'git', _id: 'git-team' });

  const result = filterTeams([localTeam, gitTeam], { source: 'local' });

  expect(result).toHaveLength(1);
  expect(result[0]._id).toBe('local-team');
});
```

## Coverage

**Requirements:**
- Minimum 80% branch coverage
- Minimum 80% function coverage
- Minimum 80% line coverage
- Minimum 80% statement coverage

**View Coverage:**
```bash
npm run test:coverage
# Opens coverage/index.html in browser
```

**Coverage Configuration (vitest.config.ts):**
```typescript
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      exclude: [
        'node_modules/',
        'dist/',
        '**/*.test.ts',
        '**/__fixtures__/**',
      ],
      lines: 80,
      functions: 80,
      branches: 80,
      statements: 80,
    },
  },
});
```

**Coverage Exclusions:**
- Test files themselves (`.test.ts`)
- Fixture/mock files
- Generated or compiled code
- Index/barrel files that only re-export

## Test Types

**Unit Tests:**
- Scope: Single function or method in isolation
- Mocking: All external dependencies
- Location: Same file or directory as implementation
- Example: `TeamService.getTeam()` test with mocked database

**Integration Tests:**
- Scope: Multiple components working together
- Mocking: External APIs/services only (not internal functions)
- Location: Often in `__integration__/` subdirectories
- Example: REST endpoint test with real service layer but mocked database

**End-to-End (E2E) Tests:**
- Framework: Playwright or Cypress (future)
- Scope: Complete user workflows through UI
- Mocking: Minimal (real backend preferred or Docker mock services)
- Location: `e2e/` directory (separate from unit tests)
- Example: Upload team ZIP, create workflow, run execution, verify output

## Common Patterns

**Async Testing:**
```typescript
// Using async/await
it('fetches team data', async () => {
  const result = await teamService.getTeam('team-123');
  expect(result.name).toBe('Test Team');
});

// Using Promise.then (less preferred)
it('fetches team data', () => {
  return teamService.getTeam('team-123').then((result) => {
    expect(result.name).toBe('Test Team');
  });
});

// Testing rejection
it('throws on missing team', async () => {
  await expect(teamService.getTeam('nonexistent')).rejects.toThrow('TEAM_NOT_FOUND');
});
```

**Error Testing:**
```typescript
describe('error handling', () => {
  it('wraps error with context', async () => {
    mockDb.simulateError(new Error('Connection timeout'));

    const error = await expect(service.getTeam('any')).rejects.toThrow();

    expect(error.message).toContain('Failed to fetch team');
    expect(error.message).toContain('Connection timeout');
  });

  it('logs error details', async () => {
    const spy = vi.spyOn(logger, 'error');
    mockDb.simulateError(new Error('DB error'));

    await service.getTeam('any').catch(() => {});

    expect(spy).toHaveBeenCalledWith(expect.stringContaining('Failed to fetch team'), expect.objectContaining({ error: expect.any(String) }));
  });
});
```

**Edge Cases:**
```typescript
describe('edge cases', () => {
  // null / undefined inputs
  it('handles null input', async () => {
    const result = await service.getTeam(null as any);
    expect(result).toBeNull();
  });

  // empty values
  it('handles empty string input', async () => {
    const result = await service.getTeam('');
    expect(result).toBeNull();
  });

  // boundary values
  it('handles maximum length slug', async () => {
    const longSlug = 'a'.repeat(1000);
    const result = await service.getTeamBySlug(longSlug);
    expect(result).toBeNull(); // or appropriate behavior
  });

  // invalid types
  it('rejects non-string input', async () => {
    await expect(service.getTeamBySlug(123 as any)).rejects.toThrow();
  });

  // concurrent access
  it('handles concurrent requests', async () => {
    const promises = Array(10)
      .fill(null)
      .map(() => service.getTeam('team-123'));

    const results = await Promise.all(promises);
    results.forEach((r) => expect(r).toEqual(expectedTeam));
  });
});
```

**React Component Testing:**
```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TeamCard } from './TeamCard';

describe('TeamCard', () => {
  it('renders team name', () => {
    const team = createMockTeam({ name: 'My Team' });

    render(<TeamCard team={team} />);

    expect(screen.getByText('My Team')).toBeInTheDocument();
  });

  it('calls onSelect when clicked', async () => {
    const onSelect = vi.fn();
    const team = createMockTeam();

    render(<TeamCard team={team} onSelect={onSelect} />);

    await userEvent.click(screen.getByRole('button'));

    expect(onSelect).toHaveBeenCalledWith(team._id);
  });

  it('disables delete button when loading', () => {
    const team = createMockTeam();

    render(<TeamCard team={team} isDeleting={true} />);

    expect(screen.getByRole('button', { name: /delete/i })).toBeDisabled();
  });
});
```

## Test Independence

**Requirements:**
- Each test runs in isolation
- No shared mutable state between tests
- Test execution order does not affect results
- Each test sets up and tears down its own fixtures

**Bad Pattern (Shared State):**
```typescript
let service: TeamService;

describe('TeamService', () => {
  // ❌ WRONG: service is shared across all tests
  beforeEach(() => {
    service = new TeamService();
  });

  it('test 1', async () => {
    await service.addTeam({ name: 'Team A' });
  });

  it('test 2', async () => {
    // ❌ Test 2 depends on Team A from test 1
    const teams = await service.listTeams();
    expect(teams).toHaveLength(1);
  });
});
```

**Good Pattern (Isolated):**
```typescript
describe('TeamService', () => {
  let service: TeamService;
  let mockDb: MockMongoose;

  beforeEach(() => {
    // ✅ Fresh setup per test
    mockDb = createMockDatabase();
    service = new TeamService(mockDb);
  });

  afterEach(async () => {
    // ✅ Cleanup per test
    await mockDb.cleanup();
  });

  it('test 1', async () => {
    await service.addTeam({ name: 'Team A' });
    const teams = await service.listTeams();
    expect(teams).toHaveLength(1);
  });

  it('test 2', async () => {
    // ✅ Fresh database, no dependency on test 1
    const teams = await service.listTeams();
    expect(teams).toHaveLength(0);
  });
});
```

## Pre-Commit Testing

**Enforced:**
- ESLint must pass (`npm run lint`)
- TypeScript must compile without errors (`npx tsc --noEmit`)
- All tests must pass (`npm run test`)
- Coverage must be ≥80% on all dimensions

**Git Hooks:**
- Husky (pre-commit hook) prevents commits that fail linting or tests
- Command: `npm run pre-commit` (runs lint + test + coverage check)

---

*Testing analysis: 2026-03-23*
