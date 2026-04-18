## ADDED Requirements

### Requirement: Team interface
The shared package SHALL export a `Team` interface with fields: `_id` (string), `name` (string), `slug` (string, unique kebab-case), `source` ('zip' | 'git' | 'local'), `sourceMeta` (object with optional originalName, gitUrl, localPath), `fsPath` (string), `claudeMdPreview` (string, first 500 chars), `agentCount` (number), `createdAt` (Date), `updatedAt` (Date).

#### Scenario: Team interface is importable
- **WHEN** server or client imports `Team` from shared types
- **THEN** TypeScript provides full type checking on all Team fields

### Requirement: Workflow and WorkflowNode interfaces
The shared package SHALL export `Workflow`, `WorkflowNode`, and `WorkflowEdge` interfaces. `WorkflowNode` SHALL include `id`, `teamId`, `teamSlug`, `label`, `position` ({x, y}), and `config` (command, workingDir, readPaths, writePaths, autoProceed, timeoutSeconds, envOverrides). `Workflow` SHALL include `_id`, `name`, `description`, `isTemplate`, `nodes` (WorkflowNode[]), `edges` (WorkflowEdge[]), `createdAt`, `updatedAt`.

#### Scenario: WorkflowNode config includes all execution parameters
- **WHEN** creating a WorkflowNode type
- **THEN** TypeScript requires command (string), workingDir (string), readPaths (string[]), writePaths (string[]), autoProceed (boolean), timeoutSeconds (number), envOverrides (Record<string, string>)

### Requirement: Run and RunNode interfaces
The shared package SHALL export `Run`, `RunNode`, `RunNodeLog` interfaces and `NodeState`, `RunState` type unions. `NodeState` SHALL be 'PENDING' | 'RUNNING' | 'CHECKING' | 'PAUSED_FOR_REVIEW' | 'COMPLETE' | 'ERROR' | 'SKIPPED'. `RunState` SHALL be 'PENDING' | 'RUNNING' | 'PAUSED' | 'COMPLETE' | 'ERROR' | 'CANCELLED'.

#### Scenario: NodeState type covers all execution states
- **WHEN** assigning a value to a NodeState variable
- **THEN** TypeScript only allows the 7 defined states

#### Scenario: Run includes workflow snapshot
- **WHEN** creating a Run type
- **THEN** TypeScript requires `workflowSnapshot` field of type Workflow

### Requirement: ErrorResponse interface
The shared package SHALL export an `ErrorResponse` interface with `error` (string, machine-readable code), `message` (string, human-readable), and optional `details` (unknown).

#### Scenario: Error response matches API contract
- **WHEN** server returns an error
- **THEN** the response body conforms to ErrorResponse interface

### Requirement: Socket.IO event interfaces
The shared package SHALL export interfaces for all Socket.IO events: `RunStateEvent`, `RunNodeStateEvent`, `RunCompleteEvent`, `PtyOutputEvent` (with source: 'pty' | 'chat'), `WorkspaceChangeEvent`, `ReconnectCatchupEvent`.

#### Scenario: PtyOutputEvent includes source discriminator
- **WHEN** creating a PtyOutputEvent
- **THEN** TypeScript requires `source` field with value 'pty' or 'chat'
