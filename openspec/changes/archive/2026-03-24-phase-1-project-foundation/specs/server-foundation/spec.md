## ADDED Requirements

### Requirement: Express server initialization

The server SHALL initialize Express 4.x with the following middleware stack in order: CORS (cors 2.x, allow origin from Vite dev server), JSON body parser, and a global error handler. The server SHALL bind to `BIND_HOST:PORT` (defaults: 127.0.0.1:3001).

#### Scenario: Server starts and listens

- **WHEN** running `npm start` or `npm run dev -w server`
- **THEN** Express server starts listening on 127.0.0.1:3001 and logs "Server listening on http://127.0.0.1:3001"

#### Scenario: CORS allows Vite dev server

- **WHEN** Vite dev server on port 5174 sends a request to the Express API
- **THEN** the server responds with appropriate CORS headers allowing the request

### Requirement: Socket.IO server initialization

The server SHALL initialize Socket.IO 4.x attached to the Express HTTP server. Socket.IO SHALL use the default namespace `/`. The server SHALL handle `join` and `leave` events for room subscription.

#### Scenario: Client joins a room

- **WHEN** a Socket.IO client emits `join` with `{ room: 'run:2026-03-23-001' }`
- **THEN** the client is added to that room and receives events emitted to it

### Requirement: Health check endpoint

The server SHALL expose `GET /api/v1/health` that returns `{ status: 'ok', mongodb: 'connected' | 'disconnected' }` with status 200.

#### Scenario: Health check when MongoDB connected

- **WHEN** calling GET /api/v1/health with MongoDB connected
- **THEN** response is `{ status: 'ok', mongodb: 'connected' }` with status 200

### Requirement: Global error handler

The server SHALL have a global Express error handler middleware that catches all unhandled errors, logs them via winston, and returns an `ErrorResponse` with appropriate HTTP status code. The error handler SHALL NOT expose stack traces in production.

#### Scenario: Unhandled error returns structured response

- **WHEN** an API handler throws an unhandled error
- **THEN** the global error handler catches it and returns `{ error: 'INTERNAL_ERROR', message: '...' }` with status 500

### Requirement: Winston logging

The server SHALL use winston 3.x for structured logging. Log format SHALL be JSON in production and pretty-print in development. The log level SHALL be configurable via `LOG_LEVEL` environment variable (default: 'info').

#### Scenario: Log level configured via environment

- **WHEN** server starts with LOG_LEVEL=debug
- **THEN** winston logs debug-level messages to the console

### Requirement: Environment configuration

The server SHALL load environment variables from `.env` file via dotenv 16.x. The server SHALL define defaults for: PORT (3000), BIND_HOST (127.0.0.1), DATA_ROOT (./data), MONGODB_URI (mongodb://127.0.0.1:27017/oteam), LOG_LEVEL (info).

#### Scenario: Missing .env uses defaults

- **WHEN** server starts without a .env file
- **THEN** server uses default values for all configuration

### Requirement: Static file serving in production

In production mode (NODE_ENV=production), the server SHALL serve `packages/client/dist/` as static files from the root path, enabling single-port deployment.

#### Scenario: Production serves client build

- **WHEN** server runs in production with a built client
- **THEN** navigating to http://127.0.0.1:3001/ serves the React client
