## ADDED Requirements

### Requirement: TypeScript configuration
The project SHALL have a root `tsconfig.base.json` with shared compiler options (`strict: true`, `target: ES2022`, `module: NodeNext`). Each package SHALL extend the base config with package-specific settings. The shared package SHALL emit declaration files.

#### Scenario: Strict mode catches type errors
- **WHEN** code contains implicit `any` or null reference
- **THEN** TypeScript compiler reports an error

### Requirement: ESLint configuration
The project SHALL use ESLint 9.x with `@typescript-eslint/parser` and rules: `no-unused-vars` (error, _ prefix allowed), `no-console` (error except in log utilities), `@typescript-eslint/no-explicit-any` (error), `@typescript-eslint/explicit-function-return-types` (warn), `@typescript-eslint/no-floating-promises` (error).

#### Scenario: Lint catches floating promises
- **WHEN** running `npm run lint` on code with an unhandled promise
- **THEN** ESLint reports `@typescript-eslint/no-floating-promises` error

#### Scenario: Lint allows underscore-prefixed unused params
- **WHEN** a function has a parameter named `_req` that is unused
- **THEN** ESLint does not report an error

### Requirement: Prettier configuration
The project SHALL use Prettier 3.x with settings: printWidth 100, tabWidth 2, singleQuote false (double quotes), trailingComma 'es5', semi true.

#### Scenario: Format check passes on correctly formatted code
- **WHEN** running `npm run format` on the codebase
- **THEN** Prettier formats all .ts and .tsx files under packages/*/src

### Requirement: Vitest configuration
The project SHALL use Vitest 3.x with workspace-level configuration. Each package SHALL have its own Vitest config. The server package SHALL use `node` environment. The client package SHALL use `jsdom` environment.

#### Scenario: Tests run across all packages
- **WHEN** running `npm test` from root
- **THEN** Vitest discovers and runs tests from all three packages

#### Scenario: Server tests use node environment
- **WHEN** running tests in packages/server
- **THEN** Vitest uses Node.js environment (no DOM APIs)

### Requirement: .env.example file
The project SHALL include a `.env.example` file listing all environment variables with their defaults and descriptions. The actual `.env` file SHALL be gitignored.

#### Scenario: Developer copies .env.example
- **WHEN** a developer copies `.env.example` to `.env`
- **THEN** the server can start with the default values without any modifications

### Requirement: .gitignore configuration
The project SHALL have a `.gitignore` that excludes: `node_modules/`, `dist/`, `data/`, `.env`, `*.log`, `.DS_Store`, and coverage directories.

#### Scenario: Data directory is not tracked
- **WHEN** running `git status` after server creates data/ directories
- **THEN** the data/ directory does not appear in untracked files
