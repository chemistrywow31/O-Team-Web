## Why

O-Team CLI has proven several UX patterns that significantly improve the pipeline authoring and execution experience. The Web version already excels at visual canvas building and real-time chat monitoring, but lacks key workflows that CLI users rely on: AI-assisted prompt generation, mid-pipeline resume, guided onboarding, richer gate controls, workflow portability, prompt auditability, and cost visibility. Bridging these gaps makes the Web version a strict superset of CLI capabilities.

## What Changes

- **Prompt Auto-Generate**: When a node is added to the canvas or its prompt is empty, offer AI-assisted prompt generation based on workflow objective, team CLAUDE.md capabilities, pipeline position, and upstream node context. User previews and edits before confirming.
- **Resume from Node N**: Allow creating a new run that starts from any node in the pipeline, automatically reusing output artifacts from a previous run for all preceding nodes.
- **Guided Demo / Onboarding**: Ship 3 built-in demo teams (Scout, Analyst, Advisor) and a sample workflow. First-time users see a guided walkthrough that registers teams, builds the pipeline, and runs it.
- **Gate Node Edit Output + Skip**: Add "Edit output.md" (inline editor) and "Skip node" actions to nodes in PAUSED_FOR_REVIEW state, matching CLI's full gate decision tree.
- **Workflow Export/Import (YAML)**: Export a workflow (nodes, edges, config) to a git-committable YAML file. Import from YAML to recreate a workflow on canvas.
- **Prompt Audit Trail**: Save the fully-assembled prompt sent to `claude -p` as `prompt.md` per node execution, enabling full traceability of what each node actually received.
- **Run Cost Dashboard**: Display per-node cost/duration and cumulative run totals in the execution panel header and run history list items.

## Capabilities

### New Capabilities
- `prompt-autogen`: AI-assisted prompt generation for workflow nodes based on objective, team capabilities, and pipeline context
- `run-resume`: Create a new run starting from any node N, reusing completed outputs from a prior run
- `guided-onboarding`: Built-in demo teams, sample workflow, and first-time guided walkthrough
- `gate-edit-skip`: Edit output.md inline and skip node actions for paused gate nodes
- `workflow-yaml`: Export/import workflows as portable YAML files
- `prompt-audit`: Save assembled prompt.md per node execution for traceability
- `run-cost-display`: Per-node and cumulative cost/duration display in execution panel and run history

### Modified Capabilities
- `chat-execution`: Add prompt audit trail (save prompt.md alongside execution), cost tracking per node
- `run-management`: Add resume-from-node flow, skip node state transition, cost/duration display in run list

## Impact

- **Server**: New API endpoints for prompt generation, resume run, export/import YAML, edit output, skip node. Modified runner to save prompt.md and track costs.
- **Client**: New onboarding flow, prompt editor with AI assist, YAML export/import UI, edit-output modal, skip button, cost display components.
- **Shared types**: New node states (SKIPPED already exists), new run creation options (resumeFromRunId, startNodeIndex), cost aggregation fields.
- **Data**: Built-in demo team assets bundled with server package. New prompt.md files in run workspace.
- **Dependencies**: YAML library (js-yaml) for export/import. Possibly Claude API call for prompt auto-generation (or reuse existing claude -p).
