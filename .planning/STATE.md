---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: unknown
stopped_at: Completed 25-02-PLAN.md
last_updated: "2026-03-28T15:24:24.389Z"
progress:
  total_phases: 25
  completed_phases: 10
  total_plans: 23
  completed_plans: 23
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-23)

**Core value:** Users can chain multiple AI agent teams into a pipeline, execute with one click and monitor in real-time, performing human review and chat at critical nodes
**Current focus:** Phase 25 — guided-onboarding

## Current Position

Phase: 25
Plan: Not started

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
| Phase 01 P01 | 7min | 2 tasks | 17 files |
| Phase 01 P03 | 8min | 2 tasks | 19 files |
| Phase 01 P02 | 13min | 2 tasks | 17 files |
| Phase 02 P03 | 5min | 2 tasks | 7 files |
| Phase 02 P01 | 5min | 2 tasks | 8 files |
| Phase 02 P04 | 4min | 2 tasks | 13 files |
| Phase 02 P02 | 6min | 2 tasks | 5 files |
| Phase 03 P02 | 4min | 2 tasks | 6 files |
| Phase 03 P01 | 5min | 2 tasks | 5 files |
| Phase 03 P03 | 4min | 2 tasks | 9 files |
| Phase 03 P04 | 6min | 2 tasks | 17 files |
| Phase 04 P01 | 6min | 2 tasks | 9 files |
| Phase 04 P03 | 5min | 2 tasks | 8 files |
| Phase 04 P02 | 17min | 2 tasks | 7 files |
| Phase 04 P04 | 14min | 2 tasks | 16 files |
| Phase 05 P01 | 8min | 2 tasks | 6 files |
| Phase 05 P02 | 18min | 2 tasks | 6 files |
| Phase 05 P03 | 24min | 2 tasks | 17 files |
| Phase 06 P02 | 6min | 2 tasks | 11 files |
| Phase 07 P02 | 4min | 2 tasks | 4 files |
| Phase 07 P01 | 7min | 2 tasks | 7 files |
| Phase 07 P03 | 14min | 2 tasks | 14 files |
| Phase 07 P04 | 20min | 2 tasks | 14 files |
| Phase 08 P01 | 11min | 2 tasks | 8 files |
| Phase 08 P02 | 6min | 2 tasks | 5 files |
| Phase 08 P03 | 6min | 2 tasks | 13 files |
| Phase 09 P01 | 5min | 2 tasks | 11 files |
| Phase 09 P02 | 4min | 2 tasks | 18 files |
| Phase 10 P01 | 3min | 2 tasks | 3 files |
| Phase 10 P02 | 4min | 2 tasks | 10 files |
| Phase 10 P03 | 4min | 2 tasks | 7 files |
| Phase 11 P01 | 11min | 2 tasks | 20 files |
| Phase 11 P02 | 9min | 2 tasks | 11 files |
| Phase 12 P01 | 5min | 2 tasks | 7 files |
| Phase 12 P02 | 9min | 2 tasks | 6 files |
| Phase 13 P01 | 5min | 3 tasks | 8 files |
| Phase 13 P02 | 14min | 3 tasks | 34 files |
| Phase 13 P03 | 5min | 3 tasks | 21 files |
| Phase 14 P01 | 15min | 2 tasks | 13 files |
| Phase 14 P03 | 6min | 2 tasks | 12 files |
| Phase 14 P02 | 11min | 2 tasks | 7 files |
| Phase 15 P01 | 2min | 2 tasks | 4 files |
| Phase 15 P02 | 5min | 2 tasks | 10 files |
| Phase 16 P01 | 7min | 2 tasks | 11 files |
| Phase 16 P03 | 3min | 2 tasks | 8 files |
| Phase 16 P02 | 13min | 2 tasks | 7 files |
| Phase 16 P04 | 9min | 2 tasks | 16 files |
| Phase 19 P01 | 5min | 2 tasks | 7 files |
| Phase 19 P02 | 3min | 2 tasks | 7 files |
| Phase 20 P01 | 6min | 2 tasks | 9 files |
| Phase 20 P02 | 5min | 2 tasks | 11 files |
| Phase 21 P01 | 6min | 2 tasks | 6 files |
| Phase 21 P02 | 6min | 2 tasks | 10 files |
| Phase 22 P01 | 5min | 2 tasks | 6 files |
| Phase 22 P02 | 5min | 2 tasks | 12 files |
| Phase 23 P01 | 4min | 2 tasks | 3 files |
| Phase 23 P02 | 3min | 2 tasks | 7 files |
| Phase 24 P01 | 5min | 2 tasks | 6 files |
| Phase 24 P02 | 4min | 2 tasks | 7 files |
| Phase 25 P01 | 4min | 2 tasks | 10 files |
| Phase 25 P02 | 4min | 3 tasks | 11 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: 11 phases derived from 10 requirement categories plus Config, fine granularity (8-12 target)
- [Roadmap]: Phases 6/7/8/9 all depend on Phase 5 (multi-node flow) but are independent of each other
- [Phase 01]: Used Vitest 3.2 projects API (not deprecated workspace API) for root test discovery
- [Phase 01]: Added tsbuildinfo to .gitignore for TypeScript composite build cache
- [Phase 01]: Switched from jsdom to happy-dom for client test environment due to jsdom 29 ESM compatibility issues with Node 20.18
- [Phase 01]: Pinned @types/react to 18.3.28 (not 19.x) for React 18 compatibility
- [Phase 01]: Removed duplicate Mongoose runId index (field-level unique vs explicit schema.index)
- [Phase 01]: Used top-level ESM imports in Vitest tests instead of require() for module resolution
- [Phase 02]: API client layer pattern: generic wrappers in api-client.ts, domain unwrappers in teams-api.ts, store consumes domain layer
- [Phase 02]: teamStore expanded beyond shell: added selectedTeam (TeamDetail), isLoading, error, importTeam, clearError
- [Phase 02]: Used AdmZip entry manipulation for path traversal tests since addFile() sanitizes paths
- [Phase 02]: ZIP symlink detection uses Unix attribute bit (0o120000) from entry.header.attr
- [Phase 02]: Used BEM CSS naming convention for all team UI components
- [Phase 02]: Zustand selector pattern (s => s.field) for detail panel components to minimize re-renders
- [Phase 02]: Inline delete confirmation in panel footer rather than separate modal dialog
- [Phase 02]: ServiceError extends Error with code+status for structured API error mapping
- [Phase 02]: POST /teams uses multer upload.single for all requests, reads source from body to dispatch
- [Phase 02]: deleteById removes DB record first, then attempts filesystem cleanup (DB is source of truth)
- [Phase 03]: Used nanoid for client-side node ID generation (lightweight, URL-safe)
- [Phase 03]: Store nodes/edges as top-level arrays (not nested in currentWorkflow) for direct canvas binding
- [Phase 03]: deleteElements cascades to connected edges automatically (prevents orphaned edges)
- [Phase 03]: saveAsTemplate does NOT update currentWorkflow (template is a separate copy)
- [Phase 03]: Extracted checkActiveRun as private helper to DRY up update/delete active run checks
- [Phase 03]: Used type assertion (as string) for req.params to fix Express TS union type issue
- [Phase 03]: Installed @xyflow/react as dependency (required for React Flow canvas, blocking issue)
- [Phase 03]: deleteKeyCode={null} on ReactFlow to disable default delete, custom onKeyDown for undo support
- [Phase 03]: application/oteam-team MIME type for drag-drop data transfer between TeamLibraryPanel and canvas
- [Phase 03]: Added cleanup() in afterEach for happy-dom test isolation (does not auto-cleanup)
- [Phase 03]: Used local state for TeamLibraryPanel collapse (not uiStore) since only one component needs it
- [Phase 03]: Label updates via updateNodes (not updateNodeConfig) since label is on WorkflowNode not NodeConfig
- [Phase 03]: Unified NameDialog component serves both Save and Template flows via mode prop
- [Phase 04]: Topological sort via Kahn's BFS algorithm for deterministic node ordering from workflow edges
- [Phase 04]: Mode parameter controls autoProceed globally: full-auto overrides all true, step-by-step overrides all false
- [Phase 04]: Active run check uses RUNNING and PAUSED states for WORKFLOW_ALREADY_RUNNING 409 error
- [Phase 04]: All nodes start as PENDING; runner (Plan 02) is responsible for transitioning first node to RUNNING
- [Phase 04]: Used useRunStore.getState() in socket callbacks to prevent re-subscription on store updates
- [Phase 04]: Socket.IO client created with autoConnect=false for explicit connection control
- [Phase 04]: Mocked node-pty in tests (posix_spawnp fails in sandbox); verified spawn args and callbacks instead
- [Phase 04]: Added closed flag to PTYSession for async strip-ansi write-after-end guard
- [Phase 04]: WorkflowRunner.handleNodeExit fire-and-forget via void from PTY onExit callback
- [Phase 04]: POST /runs triggers workflowRunner.start() fire-and-forget, returns 201 immediately
- [Phase 04]: xterm 5.3.0 (not @xterm/xterm 6.x) to match spec requirement for xterm.js 5.x
- [Phase 04]: ExecutionPanel fixed positioning at bottom with z-index 100, hides NodeConfigPanel during execution
- [Phase 05]: transitionNode uses findOneAndUpdate with state precondition for atomic race-safe node state changes
- [Phase 05]: CHECKING intermediate state between RUNNING and final state for all exit code paths
- [Phase 05]: advanceToNextNode reloads Run from DB before starting next node for data freshness
- [Phase 05]: COMPLETE -> RUNNING valid transition to support rerun from completed nodes
- [Phase 05]: tree-kill wraps in killTree helper that catches errors (process-already-dead safe)
- [Phase 05]: Downstream node reset in rerunNode uses direct updateOne (bypasses state machine, COMPLETE->PENDING not valid)
- [Phase 05]: ServiceError codes NODE_NOT_PAUSED, INVALID_NODE_STATE, RUN_NOT_ACTIVE for structured human review API errors
- [Phase 05]: Used useRunStore.getState() in component click handlers for stable async references (consistent with Phase 4 socket pattern)
- [Phase 05]: window.confirm for CancelButton confirmation dialog (lightweight, no custom modal needed)
- [Phase 05]: NodeActions shows Rerun for PAUSED_FOR_REVIEW in addition to ERROR/COMPLETE (broader rerun support)
- [Phase 05]: ExecutionPanel header layout: tabs left, CancelButton right for clean separation
- [Phase 06]: Used CustomEvent('pty:catchup') on window for terminal catch-up data dispatch (decoupled from component tree)
- [Phase 06]: Used socket.io.on('reconnect_attempt') for Manager-level reconnect tracking
- [Phase 06]: Added setActiveRun to runStore for direct replacement during reconnect state sync
- [Phase 07]: stat-based changeType detection normalizes platform differences (macOS rename vs Linux add/delete)
- [Phase 07]: Per-file debounce key (runId:filename) for precise event deduplication without blocking other files
- [Phase 07]: Watcher stops only on true terminal states (COMPLETE, CANCELLED) not PAUSED
- [Phase 07]: Used content sniffing (512 bytes UTF-8 check) for unknown file extension MIME detection instead of external library
- [Phase 07]: workspaceRouter mounted on /runs with mergeParams: true for shared :runId access
- [Phase 07]: Used unicode arrow characters for directory expand/collapse icons (no icon library)
- [Phase 07]: Extension-to-renderer mapping (RENDERER_MAP) with utf8/base64 fallback for unknown extensions
- [Phase 07]: formatBytes co-located in BinaryRenderer and re-exported for truncation warning
- [Phase 07]: Placeholder slots for PDF/Image/HTML/CSV renderers (Plan 04 responsibility)
- [Phase 07]: react-pdf CDN worker via unpkg for pdfjs-dist (avoids bundling 2MB worker)
- [Phase 07]: SVG rendered via img tag (not inline) per design decision D4 for XSS safety
- [Phase 07]: iframe sandbox='' (empty string) for maximum HTML restriction
- [Phase 07]: CSV parsed with regex for comma-in-quotes handling (lightweight, no library)
- [Phase 07]: workspace:change events use CustomEvent dispatch pattern (consistent with Phase 6 pty:catchup)
- [Phase 07]: WorkspaceViewer re-fetches full tree on add/unlink (simple v1 approach)
- [Phase 07]: Preview tab dynamically enabled via hasWorkspaceFiles state + workspace:change listener
- [Phase 08]: ChatPtyManager is intentionally separate from PTYManager (no inheritance) - different lifecycle, no log streams, no timeout
- [Phase 08]: PtyOutputEvent source discriminator ('pty' vs 'chat') enables frontend to route events to different renderers
- [Phase 08]: Chat spawn errors silently caught to keep node in PAUSED_FOR_REVIEW state even if chat fails to start
- [Phase 08]: killChatIfActive always calls cleanupChatContext even if no active session (context file may exist from self-exited chatPty)
- [Phase 08]: /approve command is case-sensitive and whitespace-trimmed per spec
- [Phase 08]: handleValidationErrors/handleServiceError duplicated from runs.router.ts (small utilities, not worth shared extraction)
- [Phase 08]: CSS Modules for chat components (ChatBubble, ChatInput, ChatTab) rather than BEM .css files for better scoping
- [Phase 08]: CustomEvent dispatch for chat:output and chat:ready routing (consistent with existing pty:catchup and workspace:change patterns)
- [Phase 08]: selectedNode computed before useEffect hooks in ExecutionPanel to ensure auto-switch effects have access to node state
- [Phase 08]: Approve button in ChatTab calls approveNode directly via useRunStore.getState() (consistent with NodeActions pattern)
- [Phase 09]: History store fields use 'history' prefix (historyRuns, historyTotal) to avoid collision with existing execution-time runs/isLoading
- [Phase 09]: GET /runs route placed BEFORE /:runId to prevent Express path parameter capture on bare root
- [Phase 09]: useRunStore.getState() in RunDetailPanel useEffect for stable selectRun calls (consistent with Phase 4/5 pattern)
- [Phase 09]: RunsPage uses useParams for runId detection - URL is source of truth for run selection
- [Phase 10]: Used hardcoded hex values in AgentNode.css state classes for direct spec compliance
- [Phase 10]: Body background uses semantic var(--color-bg) instead of direct var(--color-asphalt)
- [Phase 10]: ToastInput type separates store input from stored Toast (autoDismiss optional at input, required in store)
- [Phase 10]: column-reverse flex for toast container so newest appears at bottom of stack
- [Phase 10]: useUIStore.getState() in ToastItem for dismiss/action to avoid re-render dependency (consistent with Phase 4/5 pattern)
- [Phase 10]: Pointer capture pattern for drag prevents Canvas interference without global state
- [Phase 10]: NodeConfigPanel always rendered in DOM (no early return null) for proper CSS slide-in/out animation
- [Phase 10]: Ref callback pattern (not useRef) for dynamic event listener attachment in useResizeHandle
- [Phase 11]: Extracted ServiceError to utils/service-error.ts with backward-compat re-export from team-service.ts
- [Phase 11]: Used vi.hoisted() pattern in Vitest for sharing mock classes across vi.mock factories
- [Phase 11]: authMiddleware checks req.originalUrl for health exemption; validateRequest uses 'Request validation failed' message
- [Phase 11]: ConfigService uses static methods pattern, API key never in ConfigResponse (apiKeyConfigured boolean), Winston redactSensitive custom format
- [Phase 12]: Path traversal detection via segment split (not regex) for clarity and reliability
- [Phase 12]: Symlinks resolved via fs.stat follow to include directory-pointing symlinks
- [Phase 12]: Sort order: visible directories case-insensitive first, then hidden directories case-insensitive
- [Phase 12]: express-validator custom() for path validation before reaching service layer
- [Phase 12]: Cached expanded children in Record map for instant re-expand after collapse without re-fetching
- [Phase 12]: Used unicode triangle character for chevron in FolderBrowser instead of icon library
- [Phase 12]: Button elements for folder names and breadcrumbs for keyboard accessibility
- [Phase 13]: Flat dot-notation keys (section.element) for translation files instead of nested JSON objects
- [Phase 13]: i18n import placed at line 1 of main.tsx to ensure initialization before React render
- [Phase 13]: LanguageSwitcher uses radiogroup ARIA pattern with aria-checked for accessibility
- [Phase 13]: Language detection uses startsWith('zh') to match zh-TW language code from i18next
- [Phase 13]: TAB_CONFIG changed from static labels to labelKey pattern for i18n compatibility
- [Phase 13]: formatDuration returns null instead of string for i18n fallback in JSX
- [Phase 13]: RunListFilter state names (COMPLETE, ERROR etc.) kept as technical identifiers, only All label translated
- [Phase 13]: i18n test helper includes LanguageDetector and zh-TW translations for full language switching test coverage
- [Phase 14]: Backslash escaping before quote/dollar/backtick to prevent double-escaping in command assembly
- [Phase 14]: Context cleanup uses targeted file removal (input.md, task-prompt.md, output.md) not recursive rm of context/ directory
- [Phase 14]: Updated 5 existing test fixtures for new prompt/taskName required fields on shared types
- [Phase 14]: Advanced toggle collapsed by default hiding command/workingDir/readPaths/writePaths behind expandable section
- [Phase 14]: Empty taskName converted to undefined before API call to avoid sending empty strings in POST body
- [Phase 14]: assembleCommand returns empty for empty prompt, enabling fallback to stored node.command for backward compatibility
- [Phase 14]: Context relay in both autoProceed and manual-review handleNodeExit branches ensures next node always has context
- [Phase 14]: Team fsPath batch-fetched via single TeamModel.find with $in query for createRun efficiency
- [Phase 15]: fetchWorkflowList returns data without mutating store state (panel manages its own list)
- [Phase 15]: loadFromTemplate shallow-copies nodes/edges to prevent reference sharing with template source
- [Phase 15]: deleteWorkflowById conditionally resets canvas only when deleting the currently-loaded workflow
- [Phase 15]: vi.hoisted() for toast mock sharing in WorkflowBrowserPanel tests
- [Phase 15]: WorkflowBrowserPanel positioned absolutely below toolbar (top:48px) with z-index 50
- [Phase 15]: Delete-current-workflow detection: check store.currentWorkflow===null after deleteWorkflowById
- [Phase 16]: All execution uses claude -p --output-format stream-json --verbose (D1 implementation)
- [Phase 16]: assembleCommand(false) no longer returns bare 'claude' - both modes produce stream-json command
- [Phase 16]: deleteRun uses dynamic import for fs/promises rm to avoid unused import overhead
- [Phase 16]: cancelHistoryRun as separate action from cancelRun to update historyRuns instead of activeRun
- [Phase 16]: Node progress counts COMPLETE + ERROR + SKIPPED states as completed in RunListItem
- [Phase 16]: Timeout handling moved from PTYManager to WorkflowRunner private timeoutTimers Map
- [Phase 16]: sendChat method removed; follow-up prompts always spawn new claude -p process via followUpPrompt
- [Phase 16]: Log streams created directly in startNode onOutput callback to preserve ChatPtyManager lightweight design
- [Phase 16]: ChatInput accepts optional placeholder prop for context-aware hints
- [Phase 16]: ChatTab conditional input bar: isPaused AND NOT isAutoProceed; Approve only when isComplete
- [Phase 16]: uiStore activeTab type narrowed to chat|preview (terminal removed), default changed to chat
- [Phase 16]: TerminalTab file preserved but import removed from ExecutionPanel (cleanup deferred)
- [Phase 19]: AssembledCommand stores raw unescaped prompt separate from shell-escaped command for audit trail
- [Phase 19]: prompt.md written synchronously before spawn; follow-up appends with ISO timestamp separator
- [Phase 19]: GET prompt endpoint returns { content: null } for missing files rather than 404 error
- [Phase 19]: PromptViewer rendered via React fragment alongside NodeActions div (not portal) for simplicity
- [Phase 20]: Used $inc for costUsd accumulation (not $set) so follow-up prompts add to total cost
- [Phase 20]: persistNodeCost emits run:node:state with accumulated cost for real-time display via findOneAndUpdate({new:true})
- [Phase 20]: formatCost returns null for zero/falsy values (not $0.00) for graceful pre-upgrade run handling
- [Phase 20]: Cost badge uses acid green (#c8ff00) with translucent background, monospace font for visual consistency
- [Phase 21]: skipNode uses fs/promises for async input.md pass-through instead of context-relay module
- [Phase 21]: PUT output returns 409 NODE_NOT_PAUSED for non-PAUSED_FOR_REVIEW nodes to indicate conflict
- [Phase 21]: vi.hoisted() pattern for fs/promises mock sharing in workflow-runner tests
- [Phase 21]: OutputEditor renders inline (not modal) for quick edit workflow; Save & Approve combines PUT output + approveNode sequentially
- [Phase 22]: Source run validation checks both node state COMPLETE and output.md file existence on disk
- [Phase 22]: startNodeIndex=0 treated as fresh run (no resume logic applied)
- [Phase 22]: resumedFrom stored on run document for WorkflowRunner to detect at start time
- [Phase 22]: Prior nodes marked COMPLETE with source timestamps for accurate history
- [Phase 22]: Context relay from N-1 to N ensures resumed node has upstream context
- [Phase 22]: Resume button shown on every node in NodeStateList so user can pick any resume point
- [Phase 22]: ConfirmDialog reused for resume flow alongside cancel/delete via extended confirmAction state
- [Phase 22]: useNavigate to / after resume to bring user to canvas where new active run appears
- [Phase 23]: Used child_process.execFile (not node-pty) for one-shot claude -p calls
- [Phase 23]: Used useUIStore.getState().addToast() for cross-store toast in workflowStore prompt generation actions
- [Phase 24]: exportYaml returns { yaml, slug } to avoid double DB query for filename derivation
- [Phase 24]: express.text() per-route middleware on /import to handle YAML body alongside global express.json()
- [Phase 24]: /import route placed before :workflowId routes to prevent Express treating 'import' as a parameter
- [Phase 24]: Raw fetch (not apiGet/apiPost) for YAML export/import since they handle non-JSON content types
- [Phase 24]: Browser file download via temporary anchor element with URL.createObjectURL
- [Phase 24]: importYaml returns result to Toolbar for dialog display rather than auto-loading onto canvas
- [Phase 25]: Used fs.cp recursive for demo team asset copying to data/teams/ directory
- [Phase 25]: DemoService idempotency via slug/name lookup before create for duplicate prevention
- [Phase 25]: autoSetup wrapped in try/catch with warn log so demo failure does not crash server
- [Phase 25]: Team source type extended with 'demo' variant for bundled vs user-imported distinction
- [Phase 25]: localStorage key oteam:onboarding-complete for skip/complete persistence
- [Phase 25]: POST /config/load-demo route added to config.router.ts (missing from Plan 01)
- [Phase 25]: EmptyTeamsState extended with optional onLoadDemo/isDemoLoading props for backward compat

### Roadmap Evolution

- Phase 14 added: Pipeline Auto-Config — prompt-centric node config with auto-generated CLI commands and cross-team context relay
- Phase 15 added: Workflow & Template Browser — browse/load/delete workflows and templates from Canvas page drawer panel
- Phase 16 added: Chat-First Execution & Run Management — replace terminal with chat UI (stream-json), add run cancel/delete

### Pending Todos

None yet.

### Blockers/Concerns

None yet.

## Session Continuity

Last session: 2026-03-28T15:19:33.755Z
Stopped at: Completed 25-02-PLAN.md
Resume file: None
