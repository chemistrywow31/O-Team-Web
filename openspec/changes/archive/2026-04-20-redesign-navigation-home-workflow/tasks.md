## 1. Top navigation shell

- [x] 1.1 Create `TopNav.tsx` + `TopNav.css` with 3 destinations (Home / Workflow / Activity), brand mark, language switcher
- [x] 1.2 Swap `<Sidebar />` for `<TopNav />` in `App.tsx`; layout becomes `flex-direction: column` with `margin-top: var(--topnav-height)` on `.app-main`
- [x] 1.3 Active-run badge renders on Activity destination when `runStore.dashboardRuns.length > 0`
- [x] 1.4 Language switcher reused in top-right cluster
- [x] 1.5 Responsive rule: hide text labels on narrow viewports, keep icons

## 2. Routing table

- [x] 2.1 `main.tsx` canonical routes: `/`, `/w`, `/w/:workflowId`, `/activity`
- [x] 2.2 Legacy redirects: `/dashboard` → `/`, `/canvas` → `/w`, `/canvas/:workflowId` → `/w/:workflowId`
- [x] 2.3 Retain legacy paths for `/teams`, `/chains`, `/runs`, `/runs/:runId`, `/schedules` until their own redesign ships
- [x] 2.4 `LegacyCanvasRedirect` preserves the `:workflowId` param on redirect

## 3. Command palette

- [x] 3.1 Keyboard trigger: `⌘K` on macOS, `Ctrl+K` elsewhere
- [x] 3.2 Default command list: New workflow, Go to Home, Go to Activity, Manage Teams
- [x] 3.3 Substring filter on label
- [x] 3.4 Close on Escape, outside click, or selection
- [x] 3.5 Blurred backdrop + spring-ease slide-in

## 4. Home page

- [x] 4.1 `HomePage.tsx` + `HomePage.css` with hero, recent-workflows grid, teams strip, activity ticker
- [x] 4.2 Fetch workflows via `fetchWorkflows(false)` on mount, sort by `updatedAt` desc, show top 6
- [x] 4.3 Teams strip shows up to 8 team chips plus an import CTA
- [x] 4.4 Activity ticker shows active runs with pulse + last 3 history runs
- [x] 4.5 Hero orbs animate via `orbDrift` keyframes; skeleton shimmer for loading cards
- [x] 4.6 Empty states: no workflows → empty card CTA; no teams → import CTA

## 5. Workflow page shell

- [x] 5.1 `WorkflowPage.tsx` + `WorkflowPage.css` with 3-column body
- [x] 5.2 Load workflow on mount via `workflowId` param; reset on unmount unless a run is active
- [x] 5.3 Auto-select the currently RUNNING / PAUSED_FOR_REVIEW / CHECKING node during execution
- [x] 5.4 `beforeunload` still warns on tab close when dirty
- [x] 5.5 In-app route changes no longer blocked by confirm dialog

## 6. Node Library

- [x] 6.1 `NodeLibraryPanel.tsx` collapsed rail by default (48 px)
- [x] 6.2 Expanded state (260 px) with Team / Prompt tabs, search, drag hint
- [x] 6.3 Team drag payload MIME `application/oteam-team` with `{teamId, teamSlug, teamName}`
- [x] 6.4 Prompt drag payload MIME `application/oteam-prompt` with `{presetId, label, prompt}`
- [x] 6.5 Built-in prompt presets: Summarize, Extract facts, Rewrite, Blank prompt

## 7. Canvas — mixed node types

- [x] 7.1 `WorkflowCanvasV2.tsx` registers both `agentNode` and `promptNode` node types
- [x] 7.2 Derive React Flow node `type` from underlying `WorkflowNode`: `isPromptNode(n) ? "promptNode" : "agentNode"`
- [x] 7.3 `onDrop` reads `application/oteam-team` → `addNode`, `application/oteam-prompt` → `addPromptNode`
- [x] 7.4 Edge creation, self-connect prevention, duplicate prevention unchanged
- [x] 7.5 Execution-mode guards (no drag, no delete) retained

## 8. Prompt node implementation

- [x] 8.1 `PromptNode.tsx` + `PromptNode.css` with cyan accent, prompt preview, state labels
- [x] 8.2 `isPromptNode(node)` helper checks `teamSlug === "__prompt__"` or `teamId === "__prompt__"`
- [x] 8.3 `workflowStore.addPromptNode(label, prompt, position)` creates sentinel-valued node
- [x] 8.4 `workflowStore.updateNodeLabel(nodeId, label)` for inline name edits
- [x] 8.5 Server-side execution of prompt nodes — shipped in `2026-04-20-execute-prompt-nodes`

## 9. Unified right panel

- [x] 9.1 `WorkflowRightPanel.tsx` with 3 tabs (Config / Run / Live), left-edge resize handle
- [x] 9.2 Auto-tab logic: execution → Live, node selected → Config, else → Run
- [x] 9.3 `userPickedTab` flag preserves manual tab selection across store changes
- [x] 9.4 `NodeConfigForm.tsx` inline form; hides Advanced + File Preview for prompt nodes
- [x] 9.5 `RunSetupPanel.tsx` with mode cards (Full-Auto / Step-by-Step), task name, initial input
- [x] 9.6 `LiveRunPanel.tsx` reuses ActivityMonitor + ChatTab + WorkspaceViewer + NodeActions

## 10. Workflow toolbar

- [x] 10.1 `WorkflowToolbar.tsx` with inline rename, dirty dot, New, Open, overflow menu, primary CTA
- [x] 10.2 Primary CTA fused Save + Run: name dialog if new, `updateWorkflow` if dirty, then signal run tab
- [x] 10.3 Overflow menu: Save as Template, Generate All Prompts, Export/Import YAML
- [x] 10.4 Keyboard shortcuts: `⌘S` save (when dirty), `⌘Enter` step-by-step run (when clean), `⌘.` cancel
- [x] 10.5 Remove in-app `useBlocker` dirty-state confirmation dialog

## 11. Visual system

- [x] 11.1 Extend `App.css` with `--topnav-height`, motion tokens (`--ease-standard`, `--ease-spring`), shadow + glow tokens
- [x] 11.2 Subtle noise/gradient background on body
- [x] 11.3 Page-in animation on route change
- [x] 11.4 Canvas gets graduated radial-gradient background
- [x] 11.5 Primary CTA pulsing glow when dirty

## 12. i18n

- [x] 12.1 Add `topnav.*`, `palette.*`, `home.*`, `workflow.*` keys to `en.json` and `zh-TW.json`
- [x] 12.2 Humanise labels: `autoProceed` → "Auto-continue" / 「自動繼續」
- [x] 12.3 Full localised tooltips for command palette, library hint, block reasons

## 13. Tests & verification

- [x] 13.1 Update `App.test.tsx` assertions: `.sidebar` → `.topnav`, add `data-testid` checks for nav destinations
- [x] 13.2 Mock `workflows-api`, `teams-api`, `onboarding-api` in `App.test` so Home page loads cleanly
- [x] 13.3 Confirm `workflowStore.test.ts` (37 tests) still green after `addPromptNode` + `updateNodeLabel` additions
- [x] 13.4 Production vite build succeeds (`vite build` from client package)
- [x] 13.5 Baseline pre-existing test failures documented; no new regressions introduced

## 14. Docs (post-merge)

- [ ] 14.1 Update README screenshots — pending Activity page round so they don't go stale twice
- [ ] 14.2 Update CLAUDE.md deployment notes if routes are referenced — deferred (no route refs found in CLAUDE.md)
