## ADDED Requirements

### Requirement: npm workspaces root package.json

The root `package.json` SHALL define npm workspaces pointing to `packages/shared`, `packages/server`, and `packages/client`. The root SHALL contain shared dev scripts: `dev`, `build`, `start`, `test`, `test:watch`, `lint`, `format`.

#### Scenario: Install all workspace dependencies

- **WHEN** running `npm install` from the project root
- **THEN** all three workspace packages install their dependencies without errors

#### Scenario: Build all packages in order

- **WHEN** running `npm run build` from the project root
- **THEN** shared builds first, then server and client build in any order, all completing without errors

### Requirement: Shared package structure

The `packages/shared/` package SHALL export TypeScript interfaces and constants used by both server and client. It SHALL have its own `tsconfig.json` with `declaration: true` to emit `.d.ts` files.

#### Scenario: Import shared types from server

- **WHEN** server code imports from `@shared/types`
- **THEN** TypeScript resolves the import and provides full type information

#### Scenario: Import shared types from client

- **WHEN** client code imports from `@shared/types`
- **THEN** TypeScript resolves the import and provides full type information

### Requirement: Server package structure

The `packages/server/` package SHALL contain Express server code organized into `api/`, `services/`, `models/`, and `runner/` directories under `src/`.

#### Scenario: Server package compiles independently

- **WHEN** running `npm run build` in packages/server
- **THEN** TypeScript compiles without errors and outputs to `dist/`

### Requirement: Client package structure

The `packages/client/` package SHALL contain React + Vite client code organized into `pages/`, `components/`, and `stores/` directories under `src/`.

#### Scenario: Client package builds independently

- **WHEN** running `npm run build` in packages/client
- **THEN** Vite builds without errors and outputs to `dist/`

### Requirement: DATA_ROOT directory structure

The project SHALL create a `data/` directory (gitignored) with subdirectories `teams/`, `runs/`, `templates/` at server startup if they do not exist.

#### Scenario: First server start creates data directories

- **WHEN** server starts and `DATA_ROOT` directory does not exist
- **THEN** server creates `data/teams/`, `data/runs/`, `data/templates/` directories

### Requirement: Dev concurrent startup

The `npm run dev` script SHALL start both server and client dev servers concurrently using `concurrently`.

#### Scenario: Dev mode launches both servers

- **WHEN** running `npm run dev` from root
- **THEN** Express server starts on port 3000 and Vite dev server starts on port 5174
