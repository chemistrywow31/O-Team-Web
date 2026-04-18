# Codebase Concerns

**Analysis Date:** 2026-03-23

## Tech Debt

**API Key Encryption (Low Security):**
- Issue: `config.json` apiKey is encrypted with XOR + machine-id, which is weak encryption inadequate for production
- Files: Server configuration system (apiKey storage and retrieval functions)
- Impact: API keys stored in `DATA_ROOT/config.json` are vulnerable to compromise if file access is obtained
- Fix approach: Replace XOR encryption with OS keychain (macOS Keychain, Linux pass, Windows Credential Manager) or external secret manager (HashiCorp Vault, AWS Secrets Manager)
- Priority: High (blocks production deployment)
- Effort: 4-6 hours

**Git Clone Limitation (Feature Gap):**
- Issue: Git clone support currently restricted to `https://` protocol only; SSH key support deferred
- Files: Team upload/import logic, git integration module
- Impact: Cannot clone private repositories requiring SSH keys; restricts use cases for teams with private repos
- Fix approach: Add SSH key handling via environment variable or config file; conditionally support both HTTPS and SSH based on URL protocol
- Priority: Medium (future feature, not blocking MVP)
- Effort: 3-4 hours

**Automatic Cleanup Cron Job (Missing):**
- Issue: `autoCleanupDays` field is reserved in config but cleanup logic not yet implemented
- Files: Run model, server startup/maintenance module
- Impact: Old runs and workspace files accumulate indefinitely; disk space grows unbounded over time
- Fix approach: Implement cron job (node-cron or similar) to query runs older than `autoCleanupDays` and recursively delete workspace directories
- Priority: Medium (becomes urgent at scale with high run volume)
- Effort: 2-3 hours

**Graffiti Asset Integration (UX Polish):**
- Issue: Visual theme includes reference to SVG/PNG graffiti assets (~11 icons/decorations) but actual assets not yet created or integrated
- Files: Frontend CSS/theme system, React components (AgentNode, UI decorations)
- Impact: UI appears incomplete; visual identity not fully realized
- Fix approach: Design or source 11 graffiti-style SVG/PNG assets; integrate into theme system; defer to Phase D completion review
- Priority: Low (Phase D polish, not blocking functionality)
- Effort: 4-6 hours (design work)

---

## Security Considerations

**Weak API Key Storage:**
- Risk: If `DATA_ROOT/config.json` is compromised (e.g., backup breach, supply chain attack), API key is trivially decrypted via XOR operation
- Files: Server config loading and encryption utilities
- Current mitigation: Recommends using environment variable `ANTHROPIC_API_KEY` as primary source (better than file storage)
- Recommendations:
  - Prioritize environment variable usage in documentation
  - Implement OS keychain backend before allowing file-based API key storage in production
  - Add warning on startup if API key is stored in config.json

**Network Binding Default Safe but Requires Documentation:**
- Risk: `BIND_HOST=0.0.0.0` exposes server to all interfaces; misconfiguration could allow unauthorized access from network
- Files: Server initialization, environment variable handling
- Current mitigation: Default binding to `127.0.0.1` (localhost only); warning logged when binding to `0.0.0.0`
- Recommendations:
  - Enforce firewall configuration documentation for self-hosted deployments
  - Add startup error if `BIND_HOST=0.0.0.0` is detected without explicit confirmation env var
  - Document security implications clearly in README

**ZIP Upload Validation:**
- Risk: ZIP bomb attacks, path traversal in extracted files, symlink attacks
- Files: Team upload endpoint (`POST /teams/upload`), ZIP extraction logic
- Current mitigation: Implements validation rules (maxSizeMb: 100MB, maxEntries: 5000, maxUncompressedMb: 500MB, forbidPathTraversal, forbidSymlinks, require CLAUDE.md)
- Recommendations:
  - Validate that path traversal check uses consistent path.sep handling across platforms
  - Test symlink handling on macOS/Linux
  - Consider stricter limits (maxEntries 1000, maxUncompressedMb 200) depending on usage patterns

**Workspace Path Traversal Protection:**
- Risk: `GET /runs/:runId/workspace/file?path=` endpoint could allow reading arbitrary files if path validation is weak
- Files: File preview endpoint, path resolution utility (safeWorkspacePath)
- Current mitigation: Implements strict path validation (resolves to canonical path, checks it remains within workspaceRoot)
- Recommendations:
  - Ensure validation uses `path.resolve()` correctly (handles `.` and `..` properly)
  - Add integration tests for edge cases: `.`, `..`, `../../../etc/passwd`, symlinks
  - Log all path traversal attempts for security auditing

**API Key Exposure in Logs/Events:**
- Risk: Accidental logging of ANTHROPIC_API_KEY environment variable or config values
- Files: Server logging, Socket.IO events, API responses
- Current mitigation: Spec states "API key 不得出現在任何 API response、log 檔案或 WebSocket 事件中"
- Recommendations:
  - Implement global log sanitizer that redacts `ANTHROPIC_API_KEY`, `apiKey`, bearer tokens
  - Add automated tests that check logs and API responses for sensitive patterns
  - Review all error messages and exception handling to ensure keys are never stringified

---

## Performance Bottlenecks

**Single-Node Pipeline Execution (Inherent Limitation):**
- Problem: Architecture enforces serial execution (`同一時間最多 1 個節點執行`) — no parallel execution of workflow nodes
- Files: WorkflowRunner state machine (`startNode()` method)
- Cause: Design decision to keep execution model simple and deterministic; parallel execution would require significant architectural changes (PTY isolation, workspace locking, distributed state)
- Improvement path: If parallel execution becomes requirement, would need:
  - Process isolation per node (container or VM)
  - Distributed workspace locking (Redis-based or Etcd)
  - Independent PTY sessions per parallel node
  - State machine redesign for concurrent node handling
- Current impact: Pipeline throughput limited by slowest node; not suitable for long-running sequential tasks
- Workaround: Users can design workflow to minimize node count and duration

**80ms PTY Buffer Flush Interval:**
- Problem: Fixed 80ms batch interval may be suboptimal — too frequent causes CPU load, too infrequent delays visible output
- Files: PTY manager buffer flush logic
- Cause: Fixed interval chosen as compromise; not adaptive to load
- Improvement path: Consider making flush interval configurable via environment variable; evaluate dynamic batching based on buffer size
- Priority: Low (not critical unless high-traffic scenarios)

**Clean Log Truncation to 5000 Characters:**
- Problem: Chat context injection includes only last 5000 characters of clean.log (~100-150 lines)
- Files: Chat context generation (`.chat-context-{nodeId}.md`)
- Cause: Fixed limit to keep context window reasonable for token usage
- Impact: Users with high-verbosity CLI output may lose important context in chat mode
- Improvement path: Make truncation size configurable; consider smart summary instead of naive truncation
- Priority: Low (can be addressed with user feedback)

**Workspace Directory Tree Depth Limit (3 Levels):**
- Problem: Chat context only displays first 3 levels of workspace directory tree; deeper directories truncated
- Files: Chat context generation, workspace tree rendering
- Cause: Token budget constraint for context injection
- Impact: Users with deeply nested workspaces cannot see full directory structure in chat
- Improvement path: Implement smart tree collapsing (show only modified/important directories); configurable depth limit
- Priority: Low (acceptable for typical use)

**File Preview Size Limit (5MB):**
- Problem: Files larger than 5MB are truncated to first 50KB for preview
- Files: File preview endpoint, FilePreview React component
- Cause: Prevent memory bloat and slow rendering of large files
- Impact: Users cannot preview large log files, large artifacts, binary files above threshold
- Improvement path: Implement streaming preview for large files; show preview of first/last N lines for logs
- Priority: Low (acceptable trade-off)

---

## Fragile Areas

**PTY Session Management (High Complexity):**
- Files: PTY manager implementation (node-pty integration, buffer management, timeout handling)
- Why fragile:
  - Multiple concurrent streams (raw output, clean output, Socket.IO buffering)
  - Timeout handling has two-stage kill process (SIGTERM then SIGKILL) with 5s delay — timing-sensitive
  - Process tree killing (tree-kill) may fail on some OSes or shell contexts
  - PTY spawning requires correct environment setup (ANTHROPIC_API_KEY injection, terminal settings)
- Safe modification:
  - Add comprehensive logging at each PTY lifecycle stage
  - Test timeout handling on different shell types (bash, sh, zsh, fish)
  - Validate tree-kill works on all supported platforms
  - Mock node-pty in unit tests instead of spawning real processes
- Test coverage gaps:
  - Timeout edge cases (process ignoring SIGTERM)
  - Process tree killing with deeply nested children
  - PTY output buffering under high throughput
  - Crash recovery during active execution

**Crash Recovery (Known Limitations):**
- Files: recoverRuns() function, WorkflowRunner state management
- Why fragile:
  - Only marks in-flight nodes as ERROR; does not restore PTY state
  - Chat PTY cannot be recovered — new PTY must be spawned if user wants to continue chat
  - No verification that workspace state is consistent after server restart
  - If MongoDB fails during recovery, runs may be left in inconsistent state
- Known limitation documented in spec: "chatPty 無法恢復（PTY session 已隨 server crash 消失）"
- Safe modification:
  - Add transaction support to recovery process (all-or-nothing recovery)
  - Verify workspace directory integrity after recovery
  - Log recovery actions for audit trail
- Test coverage gaps:
  - Simulated server crashes during different node states
  - Partial recovery failures (MongoDB writes fail)
  - Recovery with missing workspace directories

**Chat Mode PTY Lifecycle (State Complexity):**
- Files: Chat PTY initialization (spawn in office team directory), chat message handling, approval flow
- Why fragile:
  - Chat PTY shares same room as main execution PTY, output tagged with `source: 'chat'` field
  - Chat context auto-generated with `.chat-context-{nodeId}.md` file — injection point for command injection if not sanitized
  - Chat PTY is terminated on `/approve` but may continue running if disconnected ungracefully
  - No explicit cleanup of `.chat-context-*.md` files if chat is abandoned or server crashes
- Safe modification:
  - Validate chat context file doesn't contain executable code or shell metacharacters
  - Add TTL cleanup for orphaned `.chat-context-*.md` files
  - Ensure chat PTY is forcibly killed on socket disconnect
  - Add tests for multiple concurrent chat sessions on same node
- Test coverage gaps:
  - Ungraceful chat termination (socket closes, server crash during chat)
  - Context injection with special characters or large outputs
  - Multiple users attempting chat on same paused node (single-user assumption)

**Multi-Tenant Readiness (Architectural Debt):**
- Files: User/auth system (`approvedBy` field, user context)
- Why fragile:
  - `approvedBy` field is hardcoded to `'local'` string
  - No user identity system or authorization checks
  - All API operations assume single-user context (no user filtering on Run queries)
  - Workspace and log directories not partitioned by user
- Safe modification:
  - Do not attempt multi-user expansion without redesigning Run/Workflow/Team queries to filter by user
  - Do not enable public HTTP access without authentication layer
  - Audit all file operations to ensure they don't leak data between users
- Test coverage gaps:
  - Multi-user scenarios with shared workflows
  - Authorization checks on Run approval operations
  - File access isolation between users

**WebSocket Reconnection and State Consistency:**
- Files: Socket.IO setup, client socket event handlers
- Why fragile:
  - Client reconnection relies on catching up via REST API (log tail) — potential race condition if events lost
  - No explicit acknowledgment mechanism for critical state changes
  - Socket.IO room management (`run:{id}:node:{nodeId}`) may diverge from actual run state if socket disconnect happens during state transition
- Safe modification:
  - Add integration tests for socket disconnect/reconnect scenarios
  - Verify client state is consistent after reconnection
  - Consider implementing message acknowledgments for state-critical events
- Test coverage gaps:
  - Socket disconnection during state transitions (RUNNING → CHECKING)
  - Rapid reconnection/disconnection cycles
  - Multiple socket connections from same client

---

## Scaling Limits

**Single MongoDB Instance (Not Distributed):**
- Current capacity: Single MongoDB 7.x instance can handle ~1000 concurrent connections
- Limit: Breaks when run volume exceeds single-instance throughput; no replication/sharding in spec
- Scaling path:
  - Add MongoDB replica set (3+ nodes) for high availability
  - Implement connection pooling (current: implicit via Mongoose)
  - Add read replicas if heavy analytics queries are added
- Current impact: OK for single-user/dev deployment; would need redesign for multi-tenant production

**File System Storage (Not Distributed):**
- Current capacity: Single host filesystem; workspace and logs written to `DATA_ROOT`
- Limit: Hits OS filesystem limits (inode count, directory entry count) with millions of runs
- Scaling path:
  - Mount `DATA_ROOT` to network filesystem (NFS, SMB) for multi-server setup
  - Implement S3-compatible storage backend for logs (offload historical logs)
  - Partition workspace by date/region if geographic distribution needed
- Current impact: OK for ~10K runs; would need migration for higher scale

**Socket.IO Broadcast (Single Server):**
- Current capacity: Single Node.js process handles all Socket.IO connections
- Limit: Node.js event loop becomes bottleneck with 100+ concurrent sockets; no Socket.IO adapter configured
- Scaling path:
  - Add Redis adapter to Socket.IO for multi-server deployment
  - Implement message queue (RabbitMQ, Kafka) for high-throughput event distribution
- Current impact: OK for <100 concurrent sessions; would need redistribution for higher concurrency

**PTY Session Memory (Per-Server):**
- Current capacity: Each active run holds two PTY sessions (main + optional chat) in memory
- Limit: Unbounded memory growth if runs never cleaned up; 1000+ long-running sessions could exhaust heap
- Scaling path:
  - Implement autoCleanupDays cleanup (currently TODO-4)
  - Add memory monitoring with OOM alerts
  - Consider process isolation (one run per child process) for large-scale deployments
- Current impact: Manageable for <100 concurrent runs; risk with high run volume

---

## Dependencies at Risk

**node-pty Version and Maintenance:**
- Risk: `node-pty 1.x` is critical dependency for PTY spawning; maintenance status should be monitored
- Impact: If maintainer becomes unavailable, bugs in PTY handling (crash recovery, timeout killing) cannot be fixed
- Migration plan: Keep dependency updated; have fallback plan to fork if necessary; consider pure-Node.js PTY alternative (if exists)
- Check: Verify node-pty has active maintenance on npm; review recent security advisories

**Express 4.x (Stable but Mature):**
- Risk: Express 4.x is stable but mature; Express 5.x exists but migration could be complex
- Impact: Missing latest security patches if updating delayed; no async/await native support (requires middleware)
- Current state: Acceptable; not urgent to migrate
- Recommendation: Monitor Express security advisories; plan migration to 5.x for future major version bump

**MongoDB 7.x Connection:**
- Risk: MongoDB driver should be updated with Express server; version mismatch could cause issues
- Impact: Old driver versions may not support latest MongoDB features or security patches
- Current state: Mongoose 8.x typically locks compatible driver version; should be compatible
- Recommendation: Keep Mongoose updated as primary means of managing MongoDB compatibility

---

## Missing Critical Features (Constraints)

**SSH Git Clone Not Supported:**
- Problem: Git clone only supports `https://`; SSH-based cloning (for private repos) not supported
- Blocks: Teams with private repositories cannot be imported via Git
- Workaround: Users must clone locally and upload as ZIP
- Priority: Medium (MVP doesn't require, but limits team adoption)

**Automatic Run Cleanup Not Implemented:**
- Problem: `autoCleanupDays` config field exists but cleanup cron job not implemented
- Blocks: Long-running systems accumulate disk usage indefinitely
- Workaround: Manual deletion of old run directories
- Priority: Medium-High (becomes critical at scale)

**Multi-User Authentication:**
- Problem: System assumes single user (`approvedBy: 'local'`); no auth/authorization layer
- Blocks: Cannot deploy as team/org tool without authentication redesign
- Workaround: Single-user installations only
- Priority: Low-Medium (out of scope for MVP, required for production multi-user)

---

## Test Coverage Gaps

**PTY Timeout and Process Killing:**
- What's not tested: SIGTERM → 5s delay → SIGKILL sequence under various conditions
- Files: PTY manager timeout handling, tree-kill integration
- Risk: Process lingering after timeout; zombie processes; incorrect exit codes
- Priority: High

**ZIP Upload Validation Edge Cases:**
- What's not tested: Path traversal with `.` and `..`, symlink attacks, ZIP bombs with exact limits
- Files: ZIP extraction and validation logic
- Risk: Security bypass if validation is incomplete
- Priority: High

**Server Crash Recovery:**
- What's not tested: Actual server crash simulation (SIGKILL mid-execution), MongoDB failure during recovery
- Files: recoverRuns() function
- Risk: Runs left in inconsistent state; workspace corruption
- Priority: High

**Socket.IO Reconnection State Consistency:**
- What's not tested: Socket disconnect during state transitions, rapid reconnect, missed events
- Files: Socket.IO event handlers, client state sync
- Risk: Client state diverges from server state
- Priority: Medium

**Chat Mode PTY Lifecycle:**
- What's not tested: Chat spawn/termination, context injection with special chars, orphaned PTY cleanup
- Files: Chat PTY initialization, cleanup
- Risk: Resource leaks, command injection via context file
- Priority: Medium

**Workspace File Preview Renderers:**
- What's not tested: Large files (>5MB), corrupted files, malformed HTML/PDF, CSV with millions of rows
- Files: FilePreview component, renderer implementations
- Risk: Crashes, memory bloat, XSS in HTML preview
- Priority: Medium

---

*Concerns audit: 2026-03-23*
