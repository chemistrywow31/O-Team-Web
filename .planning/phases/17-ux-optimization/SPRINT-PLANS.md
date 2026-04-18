# Phase 17: UX Optimization — Sprint Plans

## Overview

Based on a comprehensive UX evaluation of the O-Team system, this phase addresses 17 identified issues across 4 sprints, prioritized by user impact. Each sprint is independently shippable.

---

## Sprint 1: Error Feedback + Error Boundary + Sidebar (P0)

**Goal**: Eliminate silent failures and fix navigation confusion — the two biggest UX trust-breakers.

### Task 1.1: Chat Error Feedback

**Problem**: `useChat.sendMessage` and `cancelCurrentPrompt` swallow errors silently. Users don't know when operations fail.

**Files to modify**:
- `packages/client/src/hooks/useChat.ts`
- `packages/client/src/components/chat/ChatTab.tsx`
- `packages/client/src/components/chat/ChatBubble.tsx`
- `packages/client/src/components/chat/ChatBubble.module.css`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. In `useChat.sendMessage` catch block:
   - Mark the optimistic user message as `failed: true`
   - Set `isExecuting = false` (already done)
   - Return a flag or let ChatTab observe the failed state
2. In `useChat.cancelCurrentPrompt` catch block:
   - Import and call `toast.warning()` with i18n key `chat.cancelFailed`
3. In `ChatBubble`:
   - When `message.failed === true`, show red border + retry icon
   - Add `onRetry` callback prop → re-sends message content
4. In `ChatMessage` interface:
   - Add `failed?: boolean` field
5. i18n keys to add:
   - `chat.sendFailed` — "Message failed to send"
   - `chat.cancelFailed` — "Failed to cancel, please try again"
   - `chat.retry` — "Retry"

**Acceptance Criteria**:
- [ ] Failed send shows red-bordered message with retry button
- [ ] Clicking retry re-sends the message
- [ ] Failed cancel shows warning toast
- [ ] Tests: useChat.test.ts covers send failure + cancel failure paths

### Task 1.2: WebSocket Reconnect Error Surfacing

**Problem**: `useRunSocket.ts` lines 136-138 silently catch reconnection failures. Users see stale state.

**Files to modify**:
- `packages/client/src/hooks/useRunSocket.ts`
- `packages/client/src/stores/uiStore.ts`
- `packages/client/src/components/DisconnectionBanner.tsx`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. In `useRunSocket` reconnect handler:
   - On catch, set `uiStore.setSyncStale(true)`
   - Stale flag resets to `false` when a fresh `run:node:state` event arrives
2. In `DisconnectionBanner`:
   - When `isSyncStale && isConnected`, show amber banner: "Connected, but some data may be outdated. Refresh to sync."
   - Add refresh button that calls `window.location.reload()`
3. In `uiStore`:
   - Add `isSyncStale: boolean` and `setSyncStale(val: boolean)`

**Acceptance Criteria**:
- [ ] After reconnection failure, amber banner appears
- [ ] Banner disappears when fresh events arrive
- [ ] Refresh button reloads page
- [ ] i18n keys for stale sync message (EN + zh-TW)

### Task 1.3: React Error Boundary

**Problem**: No error boundary anywhere. A render crash causes full white screen.

**Files to create**:
- `packages/client/src/components/ErrorBoundary.tsx`
- `packages/client/src/components/ErrorBoundary.css`

**Files to modify**:
- `packages/client/src/App.tsx`
- `packages/client/src/pages/CanvasPage.tsx`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. Create `ErrorBoundary` class component:
   - `componentDidCatch`: log error to console (future: Sentry)
   - Render fallback UI: icon + "Something went wrong" + "Reload" button
   - Style with Graffiti design system (dark bg, acid accent on button)
2. Wrap in `App.tsx`:
   - Global ErrorBoundary around `<Routes>`
3. Wrap in `CanvasPage.tsx`:
   - Local ErrorBoundary around `<ExecutionPanel>` so chat crash doesn't kill canvas
4. i18n keys:
   - `error.title` — "Something went wrong"
   - `error.description` — "An unexpected error occurred"
   - `error.reload` — "Reload Page"

**Acceptance Criteria**:
- [ ] Simulated render error in ExecutionPanel shows local fallback, canvas still works
- [ ] Simulated render error in a page shows global fallback with reload button
- [ ] Graffiti-styled error UI, not browser default

### Task 1.4: Sidebar Icon Differentiation + Tooltip

**Problem**: Dashboard and Canvas icons are nearly identical (both 4-square grid). No text labels.

**Files to modify**:
- `packages/client/src/components/Sidebar.tsx`
- `packages/client/src/components/Sidebar.css`

**Implementation**:
1. Replace Dashboard icon with a distinct SVG:
   - Use a pulse/activity-monitor style icon (horizontal bars with varying widths) to convey "monitoring"
   - Keep Canvas icon as-is (grid = builder metaphor)
2. Add CSS tooltip on hover:
   - Pure CSS tooltip (::after pseudo-element, position: absolute)
   - Shows page name from i18n key
   - Appears to the right of the icon with 200ms delay
   - Arrow pointing left toward icon
3. Style tooltip with Graffiti system:
   - `background: var(--color-concrete)`, `color: var(--color-text)`, `font-family: var(--font-mono)`, `font-size: 12px`

**Acceptance Criteria**:
- [ ] Dashboard and Canvas icons are visually distinct
- [ ] Hovering any sidebar icon shows tooltip with page name
- [ ] Tooltip uses Graffiti design system colors/fonts
- [ ] No layout shift when tooltip appears

---

## Sprint 2: Unsaved Guard + Confirm Dialog + Preview Hint (P1)

**Goal**: Prevent accidental data loss and clarify disabled UI elements.

### Task 2.1: Unsaved Workflow Warning

**Problem**: `isDirty` flag exists in workflowStore but isn't surfaced in UI. Users lose edits.

**Files to modify**:
- `packages/client/src/components/canvas/Toolbar.tsx`
- `packages/client/src/components/canvas/Toolbar.css`
- `packages/client/src/pages/CanvasPage.tsx`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. In `Toolbar`:
   - When `isDirty === true`, show pulsing dot next to workflow name + "(Unsaved)" text
   - Save button: highlight with acid background when dirty, muted when clean
2. In `CanvasPage`:
   - Add `beforeunload` event listener when `isDirty === true` (browser native warning on tab close)
   - Add React Router navigation blocker (`useBlocker`) when `isDirty === true`
   - Show custom ConfirmDialog (Task 2.2) on navigation attempt: "You have unsaved changes. Discard?"

**Acceptance Criteria**:
- [ ] Dirty state shows visual indicator in Toolbar
- [ ] Save button visually highlights when unsaved
- [ ] Browser tab close triggers native "Leave page?" warning
- [ ] In-app navigation to other pages triggers custom confirm dialog
- [ ] Confirming discard navigates away; canceling stays on canvas

### Task 2.2: Custom Confirm Dialog Component

**Problem**: `window.confirm()` breaks design system immersion and isn't customizable.

**Files to create**:
- `packages/client/src/components/ui/ConfirmDialog.tsx`
- `packages/client/src/components/ui/ConfirmDialog.css`

**Files to modify**:
- `packages/client/src/components/runs/RunDetailPanel.tsx` (replace window.confirm)
- `packages/client/src/pages/DashboardPage.tsx` (replace window.confirm)
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. Create `ConfirmDialog` component:
   - Props: `open`, `title`, `message`, `confirmLabel`, `cancelLabel`, `variant` ("default" | "destructive"), `onConfirm`, `onCancel`
   - Modal overlay with Graffiti styling (dark backdrop, concrete panel, acid/magenta buttons)
   - `variant="destructive"`: confirm button uses `--color-magenta`
   - Focus trap: auto-focus confirm button, Tab cycles between buttons, Escape = cancel
   - `aria-modal="true"`, `role="alertdialog"`
2. Replace all `window.confirm()` calls:
   - RunDetailPanel delete/cancel → ConfirmDialog with destructive variant
   - DashboardPage cancel → ConfirmDialog with destructive variant

**Acceptance Criteria**:
- [ ] ConfirmDialog renders as styled modal overlay
- [ ] Destructive variant has magenta confirm button
- [ ] Keyboard navigation: Tab, Escape, Enter all work
- [ ] All `window.confirm()` calls replaced
- [ ] ARIA attributes correct for screen readers

### Task 2.3: Preview Tab Disabled State Hint

**Problem**: Preview tab is disabled when no workspace files exist but provides no explanation.

**Files to modify**:
- `packages/client/src/components/execution/ExecutionPanel.tsx`
- `packages/client/src/components/execution/ExecutionPanel.css`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. When Preview tab is disabled:
   - Add CSS tooltip: "Files will appear once execution starts"
   - Use same tooltip pattern from Sprint 1 Task 1.4
2. When first file appears (transition from disabled → enabled):
   - Add brief pulse animation on the tab (0.5s, acid border-bottom flash)
   - This draws attention to the newly available tab

**Acceptance Criteria**:
- [ ] Disabled Preview tab shows explanatory tooltip on hover
- [ ] Tab pulses briefly when it becomes enabled
- [ ] i18n keys for tooltip text (EN + zh-TW)

---

## Sprint 3: Onboarding + Config UX + Mode Explanation (P1)

**Goal**: Reduce learning curve for new users.

### Task 3.1: Canvas Empty State / First-Use Guide

**Problem**: New users see an empty canvas with no instruction on how to start.

**Files to create**:
- `packages/client/src/components/canvas/CanvasEmptyState.tsx`
- `packages/client/src/components/canvas/CanvasEmptyState.css`

**Files to modify**:
- `packages/client/src/components/canvas/WorkflowCanvas.tsx`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. Create `CanvasEmptyState` component:
   - Center-positioned overlay on empty canvas (no nodes)
   - Visual: large arrow pointing left + text "Drag a Team from the library to start"
   - Below: "or" divider + "Load a saved workflow" link (opens WorkflowBrowserPanel)
   - Graffiti-styled: spray-paint texture / stencil aesthetic
   - Fades out when first node is added
2. In `WorkflowCanvas`:
   - Render `CanvasEmptyState` when `nodes.length === 0 && !isExecutionMode`
3. Do NOT render during execution mode (canvas may legitimately be empty during loading)

**Acceptance Criteria**:
- [ ] Empty canvas shows centered guide with arrow and text
- [ ] Guide disappears when first node is placed
- [ ] "Load workflow" link opens browser panel
- [ ] Guide does not appear during execution mode

### Task 3.2: NodeConfigPanel Grouped Layout

**Problem**: All config fields are flat — prompt, command, paths, env all at same level. Information overload.

**Files to modify**:
- `packages/client/src/components/canvas/NodeConfigPanel.tsx`
- `packages/client/src/components/canvas/NodeConfigPanel.css`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. Restructure into two sections:
   - **Primary** (always visible): Label, Prompt (large textarea), AutoProceed toggle
   - **Advanced** (collapsible, default collapsed): Command override, Working Directory, Env Overrides, Read/Write Paths, Timeout
2. Advanced section:
   - Collapsible via chevron toggle button
   - Remember open/close state in uiStore (persists across node selections)
   - Label: "Advanced Configuration" with chevron icon
3. Prompt textarea:
   - Increase min-height from current to 120px
   - Auto-grow up to 300px based on content

**Acceptance Criteria**:
- [ ] Primary section shows label + prompt + autoProceed
- [ ] Advanced section is collapsed by default
- [ ] Clicking toggle expands/collapses with smooth transition
- [ ] Prompt textarea auto-grows with content
- [ ] Toggle state persists when switching between nodes

### Task 3.3: Run Mode Explanation

**Problem**: "Full-Auto" vs "Step-by-Step" modes are unexplained. Users don't understand the difference.

**Files to modify**:
- `packages/client/src/components/canvas/RunControls.tsx`
- `packages/client/src/components/canvas/RunControls.css`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. Add info icon (ℹ) next to mode selector
2. Clicking info icon toggles an inline explanation panel:
   - **Full-Auto**: "All nodes with autoProceed run automatically. Nodes without autoProceed pause for your review."
   - **Step-by-Step**: "Every node pauses after completion for your review before proceeding to the next."
3. Also add subtle helper text below the Task Name input:
   - "A name for this run (optional — auto-generated if empty)"

**Acceptance Criteria**:
- [ ] Info icon appears next to mode selector
- [ ] Clicking shows/hides explanation panel
- [ ] Task Name has helper text
- [ ] i18n keys for all new text (EN + zh-TW)

---

## Sprint 4: Loading Polish + Design Consistency + Keyboard Shortcuts (P2)

**Goal**: Raise overall polish and power-user efficiency.

### Task 4.1: Skeleton Loading Screens

**Problem**: All loading states show plain "Loading..." text. Low quality feel.

**Files to create**:
- `packages/client/src/components/ui/Skeleton.tsx`
- `packages/client/src/components/ui/Skeleton.css`

**Files to modify**:
- `packages/client/src/components/runs/RunList.tsx` (or .module.css)
- `packages/client/src/pages/DashboardPage.tsx`
- `packages/client/src/components/workspace/WorkspaceViewer.tsx`

**Implementation**:
1. Create `Skeleton` component:
   - `<Skeleton variant="text" />` — single line shimmer
   - `<Skeleton variant="rect" width={w} height={h} />` — rectangle shimmer
   - `<Skeleton variant="card" />` — card-shaped skeleton (for DashboardRunCard)
   - Animation: left-to-right shimmer using CSS gradient animation
   - Colors: `--color-concrete` base, `--color-rust` shimmer highlight
2. Apply to:
   - RunList: 5 skeleton rows while loading
   - DashboardPage: 2-3 skeleton cards while loading
   - WorkspaceViewer: skeleton file tree (3 rows with indentation)

**Acceptance Criteria**:
- [ ] Loading states show animated skeletons instead of text
- [ ] Skeletons match approximate shape of actual content
- [ ] Shimmer animation respects `prefers-reduced-motion`

### Task 4.2: Hardcoded Color Refactoring

**Problem**: ~30 hardcoded color values (`#888`, `#1a1a1a`, `#3e3e3e`) bypass CSS custom properties.

**Files to modify** (search-and-replace across):
- `packages/client/src/components/chat/ChatBubble.module.css`
- `packages/client/src/components/chat/ChatInput.module.css`
- `packages/client/src/components/chat/ChatTab.module.css`
- `packages/client/src/components/execution/ExecutionPanel.css`
- `packages/client/src/components/workspace/FileTree.css`
- `packages/client/src/components/canvas/AgentNode.css`
- Other files with hardcoded values

**Implementation**:
1. Audit all CSS files for hex values not using `var(--color-*)`
2. Map each hardcoded value to its design token:
   - `#1a1a1a` → `var(--color-concrete)`
   - `#888` / `#888888` → `var(--color-text-secondary)`
   - `#3e3e3e` → `var(--color-rust)` (or create `--color-border` if distinct)
   - `#00ff88` → `var(--color-state-running)`
   - `#ffaa00` → `var(--color-state-checking)`
3. In `AgentNode.css`:
   - Replace all state-specific colors with `--color-state-*` tokens
4. If needed, add 1-2 new tokens to App.css (e.g., `--color-border`)

**Acceptance Criteria**:
- [ ] Zero hardcoded hex colors in CSS files (except external lib overrides)
- [ ] AgentNode state colors use design system tokens
- [ ] Visual appearance unchanged (verify with screenshots)

### Task 4.3: Keyboard Shortcuts

**Problem**: No keyboard shortcuts for high-frequency actions.

**Files to create**:
- `packages/client/src/hooks/useKeyboardShortcuts.ts`

**Files to modify**:
- `packages/client/src/pages/CanvasPage.tsx`
- `packages/client/src/components/canvas/Toolbar.tsx`
- `packages/client/src/components/execution/ExecutionPanel.tsx`
- `packages/client/src/i18n/en.json`
- `packages/client/src/i18n/zh-TW.json`

**Implementation**:
1. Create `useKeyboardShortcuts` hook:
   - Register global keydown listener
   - Ignore when focus is in input/textarea (prevent conflict)
   - Platform-aware: `Cmd` on Mac, `Ctrl` on others
2. Shortcuts to register:
   - `Cmd+S` → Save workflow (prevent default browser save)
   - `Cmd+Enter` → Run workflow (only when not executing)
   - `Cmd+.` → Cancel active run
   - `1` / `2` → Switch between Chat / Preview tabs (when ExecutionPanel open)
   - `Escape` → Close ExecutionPanel / NodeConfigPanel
3. Add shortcuts hint in Toolbar:
   - Small `?` icon button that shows shortcut list overlay
   - Display as two-column table: shortcut → action

**Acceptance Criteria**:
- [ ] Cmd+S saves workflow (no browser save dialog)
- [ ] Cmd+Enter starts run when ready
- [ ] Shortcuts disabled when typing in input fields
- [ ] Shortcut help accessible via ? button
- [ ] i18n keys for shortcut descriptions (EN + zh-TW)

---

## Dependency Graph

```
Sprint 1 (P0 — trust & safety)
  └── No dependencies, can start immediately

Sprint 2 (P1 — data protection)
  └── Task 2.2 (ConfirmDialog) is used by Task 2.1 (unsaved guard)
  └── Task 2.3 uses tooltip pattern from Sprint 1 Task 1.4

Sprint 3 (P1 — learnability)
  └── No hard dependencies on Sprint 1/2

Sprint 4 (P2 — polish)
  └── No hard dependencies, but Task 4.2 is pure refactor (safest after feature sprints)
```

## Estimated Scope

| Sprint | Tasks | New Files | Modified Files | Estimated Scale |
|--------|-------|-----------|----------------|-----------------|
| 1 | 4 | 2 | ~12 | Small-Medium |
| 2 | 3 | 2 | ~8 | Small |
| 3 | 3 | 2 | ~8 | Small-Medium |
| 4 | 3 | 2 | ~15 | Medium |
