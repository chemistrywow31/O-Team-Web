## ADDED Requirements

### Requirement: MongoDB connection management
The server SHALL connect to MongoDB using the `MONGODB_URI` environment variable (default: `mongodb://127.0.0.1:27017/oteam`). The server SHALL NOT start accepting HTTP requests until the MongoDB connection is established. If the connection fails, the server SHALL log the error and exit with a non-zero code.

#### Scenario: Successful MongoDB connection
- **WHEN** server starts with a valid MONGODB_URI
- **THEN** server connects to MongoDB and logs "MongoDB connected"

#### Scenario: Failed MongoDB connection
- **WHEN** server starts with an unreachable MONGODB_URI
- **THEN** server logs the connection error and exits with code 1

### Requirement: Team Mongoose schema
The server SHALL define a Mongoose schema for the `teams` collection matching the shared `Team` interface. The schema SHALL have a unique index on `slug`. The schema SHALL enable `timestamps: true` for automatic `createdAt`/`updatedAt`.

#### Scenario: Duplicate slug rejected
- **WHEN** creating a team with a slug that already exists
- **THEN** Mongoose throws a duplicate key error (E11000)

### Requirement: Workflow Mongoose schema
The server SHALL define a Mongoose schema for the `workflows` collection matching the shared `Workflow` interface. WorkflowNode and WorkflowEdge SHALL be embedded subdocuments. The schema SHALL have a sparse index on `isTemplate`.

#### Scenario: Workflow stores embedded nodes
- **WHEN** saving a workflow with 3 nodes and 2 edges
- **THEN** the MongoDB document contains the nodes and edges as embedded arrays

### Requirement: Run Mongoose schema
The server SHALL define a Mongoose schema for the `runs` collection matching the shared `Run` interface. The schema SHALL have a unique index on `runId`, and indexes on `workflowId` and `state`. RunNode SHALL be an embedded subdocument array. The schema SHALL store `workflowSnapshot` as a complete Workflow subdocument.

#### Scenario: RunId uniqueness enforced
- **WHEN** creating a run with a runId that already exists
- **THEN** Mongoose throws a duplicate key error

#### Scenario: Run stores workflow snapshot
- **WHEN** creating a run from a workflow
- **THEN** the run document contains a complete copy of the workflow at that point in time
