# Roadmap: O-Team (Agent Office)

## Overview

O-Team delivers a street-graffiti-themed single-page application for orchestrating AI agent teams into linear pipelines. The roadmap progresses from project scaffolding through team management, canvas-based workflow design, single-node then multi-node execution with PTY streaming, crash recovery, file preview, chat-based human-in-the-loop interaction, run history, visual polish, and finally system configuration endpoints. Each phase delivers a coherent, independently verifiable capability.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Project Foundation** - Monorepo scaffolding, shared types, database schemas, Express/React skeleton, dev tooling
- [ ] **Phase 2: Teams Management** - Upload, import, list, detail, and delete AI agent teams with validation
- [ ] **Phase 3: Canvas Builder** - Drag-and-drop workflow designer with node configuration, save, and template support
- [ ] **Phase 4: Single Node Execution** - Run a single node via PTY with real-time terminal streaming to the browser
- [ ] **Phase 5: Multi-Node Pipeline Flow** - Sequential multi-node execution with state machine, human review gates, and dual-track logging
- [ ] **Phase 6: Crash Recovery & Reconnect** - Server restart recovery and Socket.IO reconnection with log catch-up
- [ ] **Phase 7: File Preview & Workspace** - Workspace file tree with multi-format preview and real-time file change updates
- [ ] **Phase 8: Chat Mode** - Interactive chat PTY during PAUSED_FOR_REVIEW for human-AI dialogue
- [ ] **Phase 9: Run History** - Browse, filter, and inspect completed and past runs
- [x] **Phase 10: Visual Polish** - Graffiti design system, animations, toast notifications, resizable panels, accessibility (completed 2026-03-24)
- [x] **Phase 11: Config & API Hardening** - System configuration endpoints, API key management, unified error responses (completed 2026-03-24)
- [ ] **Phase 12: Local File Browser** - Backend directory listing API with folder-picker UI for local team import
- [ ] **Phase 13: i18n Support** - react-i18next integration with EN/zh-TW translations and language switcher
- [x] **Phase 14: Pipeline Auto-Config** - Prompt-centric node config with auto-generated CLI commands and cross-team context relay (completed 2026-03-24)
- [x] **Phase 17: UX Optimization** - Error feedback, Error Boundary, Sidebar UX, unsaved guard, onboarding, loading polish, keyboard shortcuts (completed 2026-03-26)
- [x] **Phase 18: Iterative Review & Context Separation** - Multi-round interactive review per node (including last node), output.md as handoff-only summary separate from team's normal work (completed 2026-03-26)

## Phase Details

### Phase 1: Project Foundation
**Goal**: A working monorepo with shared types, database connectivity, Express API server, React client, and dev tooling so all subsequent phases have a solid build/test/run foundation
**Depends on**: Nothing (first phase)
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, FOUND-05, FOUND-06
**Success Criteria** (what must be TRUE):
  1. Running `npm install` from the root installs all workspace dependencies and `npm run build` compiles shared, server, and client without errors
  2. Shared TypeScript interfaces (Team, Workflow, Run, Node) are importable by both server and client packages
  3. Server starts and connects to MongoDB, creating the Team/Workflow/Run collections via Mongoose schemas
  4. React client loads in the browser with a sidebar layout and basic route navigation
  5. `npm run lint` and `npm run test` execute ESLint, Prettier checks, and Vitest with zero configuration errors
**Plans:** 3 plans

Plans:
- [x] 01-01-PLAN.md — Monorepo skeleton, shared TypeScript types, and dev tooling (ESLint/Prettier/Vitest)
- [x] 01-02-PLAN.md — Express server with MongoDB/Mongoose schemas, health endpoint, Socket.IO setup
- [x] 01-03-PLAN.md — React client with Vite, Router, Sidebar, Zustand stores, Graffiti CSS

### Phase 2: Teams Management
**Goal**: Users can upload, import, browse, inspect, and delete AI agent teams through a complete CRUD workflow
**Depends on**: Phase 1
**Requirements**: TEAM-01, TEAM-02, TEAM-03, TEAM-04, TEAM-05, TEAM-06, TEAM-07, TEAM-08
**Success Criteria** (what must be TRUE):
  1. User can upload a ZIP file containing CLAUDE.md and the system extracts it, parses the team name from the H1, and stores the team in MongoDB
  2. User can import a team via Git HTTPS URL and the system clones the repo and registers the team
  3. User can import a team via local filesystem path (symlink) and the system registers it
  4. User can view a card-based team list and click a card to see team details including full CLAUDE.md content and agent count
  5. User can delete a team and both the MongoDB record and filesystem artifacts are removed
**Plans:** 4 plans

Plans:
- [x] 02-01-PLAN.md — Backend utilities (slug, CLAUDE.md parser) and ZIP validation with security checks
- [x] 02-02-PLAN.md — TeamService business logic and Teams REST API (POST/GET/DELETE endpoints)
- [x] 02-03-PLAN.md — Frontend API client, Teams API module, and teamStore Zustand implementation
- [x] 02-04-PLAN.md — Frontend UI components (TeamCard, TeamGrid, TeamUploadDialog, TeamDetailPanel, TeamsPage)

### Phase 3: Canvas Builder
**Goal**: Users can visually design linear workflows by dragging teams onto a canvas, connecting nodes, configuring each node, and saving/templating workflows
**Depends on**: Phase 2
**Requirements**: CANV-01, CANV-02, CANV-03, CANV-04, CANV-05, CANV-06, CANV-07, CANV-08
**Success Criteria** (what must be TRUE):
  1. User can drag a team card from the Team Library panel onto the canvas to create a pipeline node
  2. User can connect nodes via drag handles to form a linear pipeline and delete nodes with undo support
  3. User can click a node to open a slide-in Config Panel and set command, workingDir, readPaths, writePaths, timeout, and autoProceed
  4. User can save a workflow to MongoDB and reload it later with all nodes, edges, and configurations intact
  5. User can save a workflow as a reusable template
**Plans:** 4/5 plans executed

Plans:
- [x] 03-01-PLAN.md — WorkflowService backend + Workflows REST API (5 CRUD endpoints with validation)
- [x] 03-02-PLAN.md — Frontend workflows-api client, apiPut helper, workflowStore Zustand full implementation
- [x] 03-03-PLAN.md — AgentNode custom component + WorkflowCanvas (React Flow, drag-drop, connect, delete+undo)
- [x] 03-04-PLAN.md — TeamLibraryPanel, NodeConfigPanel, Toolbar, NameDialog, TagInput, KeyValueEditor
- [ ] 03-05-PLAN.md — CanvasPage assembly, URL wiring, layout integration, visual verification

### Phase 4: Single Node Execution
**Goal**: Users can run a single pipeline node and see its CLI output streamed in real-time to an in-browser terminal
**Depends on**: Phase 3
**Requirements**: EXEC-00, EXEC-01, EXEC-02, EXEC-03, EXEC-04, EXEC-05, EXEC-06
**Success Criteria** (what must be TRUE):
  1. User can select execution mode before running: Full-Auto (all nodes autoProceed, runs end-to-end) or Step-by-Step (each node pauses for review)
  2. User clicks Run and the backend spawns a CLI process via node-pty with the configured command and working directory
  3. PTY stdout streams to the browser via Socket.IO (80ms batched) and renders in xterm.js with full ANSI color support
  4. Canvas switches to Execution Mode (read-only) and the running node visually indicates its active status
  5. Execution Panel appears at the bottom of the screen with a Terminal tab showing the live CLI output
**Plans:** 4 plans

Plans:
- [x] 04-01-PLAN.md — RunNode type extension, RunService (generateRunId, createRun, getRunById), Runs REST API
- [x] 04-02-PLAN.md — PTYManager (node-pty spawn, 80ms batch, dual-track logging), WorkflowRunner state machine, Socket.IO event helpers
- [x] 04-03-PLAN.md — Frontend runs-api client, Socket.IO client singleton, runStore implementation, useRunSocket hook
- [x] 04-04-PLAN.md — RunControls (mode toggle + Run button), Canvas Execution Mode, ExecutionPanel, TerminalTab (xterm.js)

### Phase 5: Multi-Node Pipeline Flow
**Goal**: Users can execute a complete linear pipeline where nodes run sequentially with automatic or manual progression, human review gates, rerun/cancel controls, and dual-track logging
**Depends on**: Phase 4
**Requirements**: FLOW-01, FLOW-02, FLOW-03, FLOW-04, FLOW-05, FLOW-06, FLOW-07, FLOW-08, FLOW-09, FLOW-10
**Success Criteria** (what must be TRUE):
  1. A multi-node pipeline executes nodes in sequence, each node transitioning through the full state machine (PENDING, RUNNING, CHECKING, COMPLETE/ERROR/PAUSED_FOR_REVIEW)
  2. Nodes with autoProceed=true automatically advance to the next node on completion; nodes with autoProceed=false pause for human review
  3. User can approve a PAUSED_FOR_REVIEW node to continue, rerun an ERROR/COMPLETE node (resetting downstream nodes), or cancel the entire run (killing the current process and skipping remaining nodes)
  4. Node timeout fires a SIGTERM followed by SIGKILL after 5 seconds, with tree-kill for the full process tree
  5. Every node execution produces both a .raw.log (with ANSI codes) and a .clean.log (stripped) on the filesystem
**Plans:** 3 plans

Plans:
- [x] 05-01-PLAN.md — Node state machine module + multi-node sequential runner with autoProceed/PAUSED/ERROR handling
- [x] 05-02-PLAN.md — PTYManager timeout with tree-kill two-phase termination + WorkflowRunner approve/rerun/cancel + LogService
- [x] 05-03-PLAN.md — REST API endpoints (approve/rerun/cancel/log) + frontend review UI (NodeActions, CancelButton, runStore, socket)

### Phase 6: Crash Recovery & Reconnect
**Goal**: The system gracefully handles server crashes and client disconnections so no run state is lost and users can resume monitoring
**Depends on**: Phase 5
**Requirements**: RECV-01, RECV-02, RECV-03, RECV-04, RECV-05
**Success Criteria** (what must be TRUE):
  1. After a server restart, previously RUNNING nodes are marked ERROR and their runs are set to PAUSED, allowing the user to rerun from the failed node
  2. Socket.IO client automatically reconnects with exponential backoff after a disconnection
  3. After reconnection, the client receives a catchup:required event and fetches missed PTY output via the REST log API using offset-based pagination
**Plans:** 2 plans

Plans:
- [x] 06-01-PLAN.md — Server crash recovery (recoverRuns), catchup:required Socket.IO event emission on room join
- [x] 06-02-PLAN.md — Client Socket.IO reconnect wiring, log catch-up logic, DisconnectionBanner UI component

### Phase 7: File Preview & Workspace
**Goal**: Users can browse the workspace file tree generated by a run and preview files in multiple formats directly in the browser
**Depends on**: Phase 5
**Requirements**: FILE-01, FILE-02, FILE-03, FILE-04, FILE-05, FILE-06, FILE-07, FILE-08, FILE-09, FILE-10, FILE-11, FILE-12, FILE-13, FILE-14
**Success Criteria** (what must be TRUE):
  1. User can browse the workspace directory tree for any run and click files to preview them
  2. Markdown renders with GFM and syntax-highlighted code blocks; PDF renders page-by-page; code files render with Prism syntax highlighting; images display inline; HTML renders in a sandboxed iframe; CSV renders as a table (up to 1000 rows); plain text and logs render in monospace
  3. Binary files show a download button; files over 5MB display a truncation warning with the first 50KB shown
  4. The workspace file tree updates in real-time via Socket.IO when files change on disk during execution
  5. A Preview tab appears in the Execution Panel when output files exist
**Plans:** 3/4 plans executed

Plans:
- [x] 07-01-PLAN.md — Shared types (FileNode, WorkspaceFileResponse), FileService (path safety, MIME detection, truncation), workspace REST API endpoints
- [x] 07-02-PLAN.md — WorkspaceWatcher (fs.watch + 200ms debounce + Socket.IO workspace:change), WorkflowRunner lifecycle integration
- [x] 07-03-PLAN.md — Client workspace API, FileTree component, FilePreview container, core renderers (Markdown, Code, Text, Binary)
- [x] 07-04-PLAN.md — Remaining renderers (PDF, Image, HTML, CSV), WorkspaceViewer assembly, Preview tab integration, real-time wiring

### Phase 8: Chat Mode
**Goal**: Users can have an interactive chat conversation with the AI agent during a PAUSED_FOR_REVIEW state, enabling true human-in-the-loop dialogue before approving or continuing
**Depends on**: Phase 5
**Requirements**: CHAT-01, CHAT-02, CHAT-03, CHAT-04, CHAT-05, CHAT-06, CHAT-07, CHAT-08
**Success Criteria** (what must be TRUE):
  1. When a node is PAUSED_FOR_REVIEW, the backend spawns a chat CLI PTY with auto-generated context injected
  2. Chat UI displays as a message-bubble chat interface (not a terminal) integrated into the Execution Panel, matching the Graffiti visual style
  3. User messages and AI responses appear as structured chat bubbles with role indicators, streamed in real-time
  4. An Approve button and quick actions are available in the Chat tab; clicking Approve triggers node approval, terminates chat PTY, and cleans up temp files
  5. The Chat tab only appears when a node is in PAUSED_FOR_REVIEW state
**Plans:** 3 plans

Plans:
- [x] 08-01-PLAN.md — Shared types (ChatReadyEvent, ChatMessageRequest/Response), ChatContextGenerator, ChatPtyManager
- [x] 08-02-PLAN.md — WorkflowRunner chat lifecycle hooks (auto-spawn, cleanup), Chat REST API route (POST /chat with /approve)
- [x] 08-03-PLAN.md — Frontend Chat UI (ChatBubble, ChatMessageList, ChatInput, ChatTab), useChat hook, ExecutionPanel integration

### Phase 9: Run History
**Goal**: Users can browse and inspect past pipeline runs to review results, logs, and workspace artifacts
**Depends on**: Phase 5
**Requirements**: HIST-01, HIST-02, HIST-03
**Success Criteria** (what must be TRUE):
  1. User can view a list of past runs grouped by date with status icons, filterable by workflow, state, and with pagination
  2. User can click a run to see its details including run metadata, per-node state list, and full workspace viewer
**Plans:** 2 plans

Plans:
- [x] 09-01-PLAN.md — Shared types, GET /runs query API (filter+paginate), client API/store extensions, utility functions
- [x] 09-02-PLAN.md — RunStatusIcon, RunList (date-grouped+filter+pagination), RunDetailPanel (meta+nodes+workspace), RunsPage dual-column layout

### Phase 10: Visual Polish
**Goal**: The application fully embodies the street graffiti visual identity with polished animations, accessible UI, toast notifications, and resizable panels
**Depends on**: Phase 3, Phase 4
**Requirements**: VIZZ-01, VIZZ-02, VIZZ-03, VIZZ-04, VIZZ-05, VIZZ-06, VIZZ-07, VIZZ-08, VIZZ-09, VIZZ-10
**Success Criteria** (what must be TRUE):
  1. The graffiti design system is applied globally: CSS custom properties define the full color palette and typography, AgentNode components show status-mapped colors with jitter/pulse animations, and AgentEdge uses the Acid Yellow-Green highlight style
  2. All animations respect prefers-reduced-motion (completely disabled when the preference is set)
  3. Toast notifications appear in the bottom-right (max 3), with error toasts persisting until dismissed, success toasts auto-dismissing after 3 seconds, and undo actions supported
  4. Socket.IO disconnection shows a full-width top banner; ExecutionPanel height and TeamLibrary width are user-resizable via drag
  5. Lighthouse accessibility score is 85 or above
**Plans:** 3/4 plans complete

Plans:
- [x] 10-01-PLAN.md — Graffiti design system CSS tokens (semantic + spacing + scrollbar) + AgentNode state colors/animations + ARIA
- [x] 10-02-PLAN.md — AgentEdge custom edge component + Toast notification system (store + helper + UI) + ConnectionBanner polish
- [x] 10-03-PLAN.md — useResizeHandle hook + ExecutionPanel/TeamLibrary resize + NodeConfigPanel slide-in animation
- [ ] 10-04-PLAN.md — Accessibility pass (focus indicators, ARIA labels, UndoToast replacement) + Lighthouse verification

### Phase 11: Config & API Hardening
**Goal**: The system exposes configuration management endpoints with secure API key handling and a unified error response format across all APIs
**Depends on**: Phase 1
**Requirements**: CONF-01, CONF-02, CONF-03, CONF-04
**Success Criteria** (what must be TRUE):
  1. GET /config returns system settings with sensitive values (API keys) redacted; PUT /config persists changes to config.json
  2. API keys are resolved from environment variables first, then config.json, and are never returned in responses or written to logs
  3. All API error responses follow a unified format with error code, message, and details fields
**Plans:** 2/2 plans complete

Plans:
- [x] 11-01-PLAN.md — Shared types (AppConfig, ConfigResponse), ServiceError extraction, validateRequest middleware, auth middleware, error handler upgrade
- [x] 11-02-PLAN.md — ConfigService (config.json persistence, API key resolution), Config API (GET/PUT /config), router validation hardening, BIND_HOST warning, apiKey log redaction

### Phase 12: Local File Browser
**Goal**: Users can visually browse their local filesystem and select a directory when importing a team via "Local Path", replacing manual path entry with an interactive folder tree
**Depends on**: Phase 2
**Requirements**: FS-BROWSE, FOLDER-PICKER (see openspec/changes/local-file-browser/specs/)
**Success Criteria** (what must be TRUE):
  1. GET /api/v1/fs/browse?path=X returns directory-only listing with name, absolute path, and hasChildren hint
  2. Path traversal attempts (.. segments) are rejected with 400 error
  3. TeamUploadDialog Local Path tab shows an interactive folder browser with expand/collapse tree navigation
  4. Clicking a folder populates the path text input; breadcrumb bar enables ancestor navigation
  5. Default starting path is the user's home directory
**Plans:** 2 plans

Plans:
- [x] 19-01-PLAN.md — Backend: assembleCommand return type change, prompt.md write/append in WorkflowRunner, GET prompt API endpoint
- [x] 19-02-PLAN.md — Frontend: fetchNodePrompt API client, PromptViewer overlay component, View Prompt button in NodeActions, i18n

Plans:
- [x] 12-01-PLAN.md — Backend fs-browse service + API endpoint + shared types
- [ ] 12-02-PLAN.md — Frontend FolderBrowser component + TeamUploadDialog integration

### Phase 13: i18n Support
**Goal**: All UI text is externalized to translation files with support for English and Traditional Chinese, with a language switcher in the sidebar
**Depends on**: Phase 1
**Requirements**: I18N-FRAMEWORK, LANGUAGE-SWITCHER (see openspec/changes/i18n-support/specs/)
**Success Criteria** (what must be TRUE):
  1. i18next is initialized with en and zh-TW resources, browser language detection, and localStorage persistence
  2. All ~40 component files use t() function instead of hardcoded English strings
  3. Language switcher in sidebar footer toggles between EN and 中 without page reload
  4. Both en.json and zh-TW.json contain complete translation coverage
  5. Existing tests continue to pass with i18n provider wrapper
**Plans:** 2 plans

Plans:
- [x] 19-01-PLAN.md — Backend: assembleCommand return type change, prompt.md write/append in WorkflowRunner, GET prompt API endpoint
- [ ] 19-02-PLAN.md — Frontend: fetchNodePrompt API client, PromptViewer overlay component, View Prompt button in NodeActions, i18n

Plans:
- [x] 13-01-PLAN.md — i18n framework setup + translation files + language switcher component
- [x] 13-02-PLAN.md — String extraction from all components (teams, canvas, execution, workspace, chat)
- [ ] 13-03-PLAN.md — Test updates with i18n provider wrapper

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 11

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Project Foundation | 3/3 | Complete | 2026-03-23 |
| 2. Teams Management | 4/4 | Complete | 2026-03-23 |
| 3. Canvas Builder | 4/4 | Complete | 2026-03-23 |
| 4. Single Node Execution | 4/4 | Complete | 2026-03-23 |
| 5. Multi-Node Pipeline Flow | 3/3 | Complete | 2026-03-23 |
| 6. Crash Recovery & Reconnect | 2/2 | Complete | 2026-03-23 |
| 7. File Preview & Workspace | 4/4 | Complete | 2026-03-23 |
| 8. Chat Mode | 3/3 | Complete | 2026-03-23 |
| 9. Run History | 2/2 | Complete | 2026-03-23 |
| 10. Visual Polish | 3/3 | Complete | 2026-03-24 |
| 11. Config & API Hardening | 2/2 | Complete | 2026-03-24 |
| 12. Local File Browser | 2/2 | Complete | 2026-03-24 |
| 13. i18n Support | 3/3 | Complete | 2026-03-24 |
| 14. Pipeline Auto-Config | 3/3 | Complete | 2026-03-24 |
| 15. Workflow & Template Browser | 2/2 | Complete    | 2026-03-24 |
| 16. Chat-First Execution & Run Mgmt | 4/4 | Complete    | 2026-03-24 |
| 17. UX Optimization | 4/4 | Complete | 2026-03-26 |
| 18. Iterative Review & Context Separation | 3/3 | Complete | 2026-03-26 |
| 19. Prompt Audit Trail | 2/2 | Complete    | 2026-03-28 |
| 20. Run Cost Display | 2/2 | Complete    | 2026-03-28 |
| 21. Gate Edit + Skip | 2/2 | Complete    | 2026-03-28 |
| 22. Resume from Node | 2/2 | Complete    | 2026-03-28 |
| 23. Prompt Auto-Generate | 2/2 | Complete    | 2026-03-28 |
| 24. Workflow YAML Export/Import | 2/2 | Complete    | 2026-03-28 |
| 25. Guided Onboarding | 2/2 | Complete    | 2026-03-28 |

### Phase 14: Pipeline Auto-Config
**Goal**: Users configure pipeline nodes with just a prompt and autoProceed toggle; the system assembles CLI commands at runtime and relays context between nodes automatically via output.md→input.md
**Depends on**: Phase 5
**Requirements**: prompt-config (7 requirements), context-relay (5 requirements) — see openspec/changes/pipeline-auto-config/specs/
**Success Criteria** (what must be TRUE):
  1. NodeConfig has prompt field, WorkflowRunner assembles CLI command at startNode time based on prompt+autoProceed
  2. Context relay copies output.md→context/input.md between nodes after successful exit
  3. NodeConfigPanel shows prompt textarea as primary field with Advanced toggle for power users
  4. Task name field on Run creation with auto-generate fallback
  5. Cleanup of context/ and output.md on run completion
**Plans:** 3/3 plans complete

Plans:
- [x] 14-01-PLAN.md — Shared types (NodeConfig.prompt, Run.taskName, RunNode.prompt), command-assembler module, context-relay module, unit tests
- [x] 14-02-PLAN.md — WorkflowRunner integration (command assembly, context setup/relay/cleanup), RunService taskName + fsPath resolution, Mongoose schema + API updates
- [x] 14-03-PLAN.md — NodeConfigPanel prompt-centric UI with Advanced toggle, RunControls task name input, runStore/runs-api taskName support, i18n translations

### Phase 15: Workflow & Template Browser
**Goal**: Users can browse, load, and delete saved workflows and templates from a drawer panel on the Canvas page, and create new workflows from templates
**Depends on**: Phase 3
**Requirements**: workflow-browser (4 requirements), template-browser (3 requirements) — see openspec/changes/workflow-list-templates/specs/
**Success Criteria** (what must be TRUE):
  1. User can open a drawer panel from the Toolbar showing saved workflows sorted by most recently updated
  2. User can click a workflow to load it, with unsaved-changes confirmation guard
  3. User can delete a workflow from the list with confirmation and toast feedback
  4. User can switch to Templates tab and browse saved templates
  5. User can click "Use Template" to populate canvas with template nodes/edges as a new unsaved workflow
  6. User can click "New" in the Toolbar to start a fresh empty workflow
  7. All new UI text has EN and zh-TW i18n translations
**Plans:** 2/2 plans complete

Plans:
- [x] 15-01-PLAN.md — Store extensions (fetchWorkflowList, loadFromTemplate, deleteWorkflowById) + i18n translation keys (EN + zh-TW)
- [x] 15-02-PLAN.md — WorkflowBrowserPanel + WorkflowListItem components, Toolbar New/Browse buttons, CanvasPage integration, tests

### Phase 16: Chat-First Execution & Run Management
**Goal**: Replace terminal-based execution with chat UI using claude -p stream-json, add run cancel/delete to history page
**Depends on**: Phase 8
**Requirements**: chat-execution (4 requirements), run-management (4 requirements) — see openspec/changes/chat-first-execution/specs/
**Success Criteria** (what must be TRUE):
  1. Node execution uses `claude -p --output-format stream-json --verbose` instead of interactive CLI
  2. ExecutionPanel shows chat bubbles (text + tool-use indicators) instead of Terminal Tab
  3. Auto-proceed nodes display results in chat and auto-advance
  4. Step-by-step nodes allow approval or follow-up prompt after completion
  5. RunDetailPanel has Cancel button (RUNNING/PAUSED) and Delete button (terminal states)
  6. DELETE /runs/:runId endpoint removes run document and workspace
  7. Multiple concurrent runs allowed for the same workflow (no 409 guard)
  8. All new UI text has EN and zh-TW i18n translations
**Plans:** 4/4 plans complete

Plans:
- [x] 16-01-PLAN.md — Shared types (ChatStreamMessage, ChatCompleteMessage), json-stream-parser module, command-assembler update (stream-json flags), Socket.IO emitters, DELETE /runs/:runId endpoint, concurrent run verification
- [x] 16-02-PLAN.md — WorkflowRunner chat-first integration (ChatPtyManager with JSON parsing in startNode, handleNodeExit update, follow-up prompt method), chat router prompt endpoint
- [x] 16-03-PLAN.md — Frontend run management UI (deleteRun API, runStore actions, RunDetailPanel Cancel/Delete buttons, RunListItem node progress + duration, i18n)
- [x] 16-04-PLAN.md — Frontend chat execution UI (useChat rewrite for structured events, ChatBubble tool_use + completion rendering, ChatTab as primary view, ExecutionPanel Terminal Tab removal, useRunSocket update, i18n)

### Phase 17: UX Optimization
**Goal**: Comprehensive UX improvement across error handling, navigation, onboarding, and polish based on full-system UX audit
**Depends on**: Phase 16
**Requirements**: UX-AUDIT (17 issues identified, 4 sprints planned) — see .planning/phases/17-ux-optimization/
**Success Criteria** (what must be TRUE):
  1. Chat send/cancel failures show visible error feedback with retry option
  2. React Error Boundary prevents full white-screen crashes
  3. Sidebar icons are distinguishable with hover tooltips
  4. Unsaved workflow changes trigger navigation guard
  5. Custom ConfirmDialog replaces all window.confirm() calls
  6. Canvas empty state guides new users to drag teams or load workflows
  7. NodeConfigPanel groups settings into Primary/Advanced sections
  8. Skeleton loading screens replace "Loading..." text
  9. All hardcoded CSS colors use design system tokens
  10. Keyboard shortcuts (Cmd+S, Cmd+Enter, Cmd+.) registered for high-frequency actions
**Plans:** 4 sprints planned

Plans:
- [x] Sprint 1 — Error feedback (chat send/cancel), WebSocket stale sync banner, React Error Boundary, Sidebar icon differentiation + tooltips
- [x] Sprint 2 — Custom ConfirmDialog (replaced all window.confirm), Unsaved workflow guard (beforeunload + useBlocker), Preview tab tooltip + pulse
- [x] Sprint 3 — Canvas empty state guide, NodeConfigPanel grouped layout (Primary/Advanced), Run mode info panel + task name helper
- [x] Sprint 4 — Skeleton loading screens (RunList/Dashboard/Workspace), hardcoded color refactor (~30 files → design tokens), keyboard shortcuts (Cmd+S/Enter/. + help panel)

### Phase 18: Iterative Review & Context Separation
**Goal**: Step-by-step 模式下每個節點（含最後節點）批准前支援多輪互動，output.md 僅作為 handoff 摘要而非取代團隊原有工作
**Depends on**: Phase 8, Phase 14, Phase 16
**Requirements**: ITER-REVIEW (multi-round per node), CTX-SEP (output.md separation), LAST-NODE (last node review support)
**Success Criteria** (what must be TRUE):
  1. Step-by-step 最後節點執行完成後進入 PAUSED_FOR_REVIEW，使用者可多輪 follow-up 互動，批准後 run COMPLETE
  2. AI 先做本職工作（寫 code、文件等），完成後額外寫 output.md handoff 摘要給下游
  3. 最後節點的 prompt 不含 output.md 指示（無下游無需 handoff）
  4. 中間節點批准後 output.md 正確 relay 到下游 context/input.md（不變）
  5. autoProceed=true 節點行為完全不受影響
  6. 最後節點 Approve 按鈕顯示「Complete / 完成」，中間節點顯示「Approve / 批准」
  7. Follow-up prompts 指示 AI 根據對話更新 output.md（非最後節點）
**Plans:** 3 sprints planned

Plans:
- [x] Sprint 1 — Backend: command-assembler prompt separation (6 suffix variants + isLastNode/isFollowUp params) + workflow-runner last-node PAUSED_FOR_REVIEW
- [x] Sprint 2 — Frontend: AgentNode/NodeActions/ExecutionPanel last-node Complete button, i18n keys (EN + zh-TW)
- [x] Sprint 3 — Tests: 92 tests passing (command-assembler 27, workflow-runner 40, NodeActions 9, ChatTab 11, context-relay 5)

### Phase 19: Prompt Audit Trail
**Goal**: Save the fully-assembled prompt as prompt.md per node execution for full traceability of what each node received
**Depends on**: Phase 14 (command-assembler), Phase 16 (chat-first execution)
**Requirements**: prompt-audit — see openspec/changes/cli-parity-enhancements/specs/prompt-audit/
**Success Criteria** (what must be TRUE):
  1. `assembleCommand()` returns `{ command, fullPrompt }` instead of just string
  2. prompt.md is written to `{workingDir}/{runId}/prompt.md` before claude process spawns
  3. Follow-up prompts are appended to prompt.md with separator and timestamp
  4. `GET /runs/:runId/nodes/:nodeId/prompt` returns prompt.md content
  5. "View Prompt" button in execution panel opens read-only viewer
**Plans:** 2/2 plans complete

Plans:
- [ ] 19-01-PLAN.md — Backend: assembleCommand return type change, prompt.md write/append in WorkflowRunner, GET prompt API endpoint
- [ ] 19-02-PLAN.md — Frontend: fetchNodePrompt API client, PromptViewer overlay component, View Prompt button in NodeActions, i18n

### Phase 20: Run Cost Display
**Goal**: Track and display per-node cost/duration and cumulative run totals in execution panel and run history
**Depends on**: Phase 16 (chat:complete events)
**Requirements**: run-cost-display — see openspec/changes/cli-parity-enhancements/specs/run-cost-display/
**Success Criteria** (what must be TRUE):
  1. RunNode schema includes `costUsd` and `durationMs` fields (default 0)
  2. chat:complete events update RunNode cost/duration in MongoDB
  3. Per-node cost/duration badge shown in execution panel
  4. Cumulative run cost shown in execution panel header
  5. Total cost and duration shown in RunListItem
**Plans:** 2/2 plans complete

Plans:
- [x] 20-01-PLAN.md — Backend: costUsd/durationMs on RunNode schema, persist on chat:complete, Socket.IO event propagation
- [x] 20-02-PLAN.md — Frontend: formatCost/formatDurationMs utilities, cost badges in execution panel and NodeStateList, total cost in RunListItem

### Phase 21: Gate Edit + Skip
**Goal**: Add "Edit Output" and "Skip" actions for paused gate nodes, completing the CLI gate decision tree
**Depends on**: Phase 18 (iterative review)
**Requirements**: gate-edit-skip — see openspec/changes/cli-parity-enhancements/specs/gate-edit-skip/
**Success Criteria** (what must be TRUE):
  1. `GET /runs/:runId/nodes/:nodeId/output` returns output.md content
  2. `PUT /runs/:runId/nodes/:nodeId/output` writes output.md (paused nodes only)
  3. `POST /runs/:runId/nodes/:nodeId/skip` transitions PAUSED_FOR_REVIEW → SKIPPED with pass-through context
  4. "Edit Output" button opens inline editor in execution panel
  5. "Skip" button skips node and advances pipeline with pass-through input
**Plans:** 2/2 plans complete

Plans:
- [x] 21-01-PLAN.md — Backend: state machine PAUSED_FOR_REVIEW->SKIPPED, WorkflowRunner.skipNode with pass-through relay, GET/PUT output and POST skip endpoints
- [x] 21-02-PLAN.md — Frontend: OutputEditor component, Edit Output and Skip buttons in NodeActions, API client functions, store actions, i18n

### Phase 22: Resume from Node
**Goal**: Allow creating a new run starting from any node N, reusing completed outputs from a prior run
**Depends on**: Phase 21 (skip node infrastructure)
**Requirements**: run-resume — see openspec/changes/cli-parity-enhancements/specs/run-resume/
**Success Criteria** (what must be TRUE):
  1. `POST /runs` accepts `resumeFromRunId` and `startNodeIndex` optional fields
  2. Source run validated: all prior nodes have output.md
  3. New run pre-marks prior nodes COMPLETE with copied artifacts
  4. Execution begins at startNodeIndex with relayed context
  5. "Resume from here" button on nodes in RunDetailPanel and execution panel
**Plans:** 2/2 plans complete

Plans:
- [x] 22-01-PLAN.md — Backend: shared types, Mongoose schema, run-service resume logic, API extension, WorkflowRunner start modification
- [x] 22-02-PLAN.md — Frontend: API client, store action, Resume button on NodeStateList/NodeActions, confirmation dialog, RunListItem metadata, i18n

### Phase 23: Prompt Auto-Generate
**Goal**: AI-assisted prompt generation for workflow nodes based on objective, team capabilities, and pipeline context
**Depends on**: Phase 14 (prompt-centric config)
**Requirements**: prompt-autogen — see openspec/changes/cli-parity-enhancements/specs/prompt-autogen/
**Success Criteria** (what must be TRUE):
  1. `POST /workflows/:workflowId/generate-prompts` generates contextual prompts via claude -p
  2. "Auto-generate prompt" button in NodeConfigPanel
  3. "Generate All Prompts" button in canvas toolbar
  4. Generated prompts shown for user review before saving
  5. Handles edge cases: no objective, missing CLAUDE.md, generation failure
**Plans:** 2/2 plans complete

Plans:
- [x] 23-01-PLAN.md — Backend: PromptGenService (meta-prompt assembly, claude -p generation), POST /workflows/:workflowId/generate-prompts endpoint
- [x] 23-02-PLAN.md — Frontend: generatePrompts API client, workflowStore actions, Auto-generate button in NodeConfigPanel, Generate All in Toolbar, i18n






### Phase 24: Workflow YAML Export/Import
**Goal**: Export/import workflows as portable, git-committable YAML files
**Depends on**: Phase 3 (workflow model)
**Requirements**: workflow-yaml — see openspec/changes/cli-parity-enhancements/specs/workflow-yaml/
**Success Criteria** (what must be TRUE):
  1. `GET /workflows/:id/export` returns YAML with download headers
  2. `POST /workflows/import` validates YAML, resolves team slugs, returns preview
  3. "Export YAML" and "Import YAML" buttons in canvas toolbar
  4. Warning dialog for unresolved team slugs during import
  5. YAML schema version "1" with all node config fields
**Plans:** 2/2 plans complete

Plans:
- [x] 24-01-PLAN.md — Backend: js-yaml dependency, WorkflowService.exportYaml/importYaml with team slug resolution, export/import API endpoints
- [x] 24-02-PLAN.md — Frontend: API client functions, Export/Import YAML toolbar buttons, ImportPreviewDialog with unresolved team warnings, i18n

### Phase 25: Guided Onboarding
**Goal**: Built-in demo teams, sample workflow, and first-time guided walkthrough for new users
**Depends on**: Phase 2 (teams), Phase 3 (canvas)
**Requirements**: guided-onboarding — see openspec/changes/cli-parity-enhancements/specs/guided-onboarding/
**Success Criteria** (what must be TRUE):
  1. 3 demo teams (Scout, Analyst, Advisor) bundled as server assets
  2. Auto-registered on first launch when teams collection is empty
  3. "Quick Insight" sample workflow template auto-created with demo teams
  4. First-time onboarding overlay with step wizard
  5. Skip and completion flags stored in localStorage
**Plans:** 2/2 plans complete

Plans:
- [x] 25-01-PLAN.md — Backend: demo team assets, DemoService (idempotent registration + sample workflow), onboarding-status API, server auto-setup
- [x] 25-02-PLAN.md — Frontend: onboarding API client, OnboardingOverlay 5-step wizard, App.tsx first-time detection, TeamsPage Load Demo button, i18n
