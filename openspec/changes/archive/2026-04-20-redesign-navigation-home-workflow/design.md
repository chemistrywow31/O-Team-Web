## Context

The O-Team-Web UI had drifted into a 6-route, densely packed information architecture where fundamental concepts overlapped:

- Dashboard was a subset of Runs
- Chains and Canvas both expressed node-sequences but in incompatible surfaces
- Schedules were a peer route despite being a property of a workflow
- Teams had 3 separate import tabs with inconsistent UX
- Canvas's right-side panel silently swapped between config and execution, losing user context

User feedback: "many features are unclear, please redesign pages and operation flow to be simple, smooth, and fancy. Keep the canvas."

The redesign had to preserve every live execution feature, the xyflow canvas, and all existing API surfaces. It also had to stay in the existing Graffiti visual system rather than reaching for a generic design language.

## Goals / Non-Goals

**Goals:**
- Collapse 6 top-level routes into 3 canonical destinations
- Merge the Chains concept into the Canvas as a second node kind so users don't choose between "linear" and "graph" upfront
- Keep right-panel content in a permanent, predictable location
- Make save+run feel like a single intentional action
- Introduce a command palette for fast navigation that also serves as a documentation surface for power features

**Non-Goals:**
- Rebuilding the xyflow canvas internals (drag, zoom, selection, edges) — those work well
- Changing the server workflow schema — all new behaviour rides on existing fields via a sentinel value
- Shipping a fresh Activity / Teams page in this round (tracked separately)
- Supporting server-side execution of Prompt nodes (tracked separately; UI only in this round)

## Decisions

### 1. Pick sentinel `"__prompt__"` instead of adding a `kind` field to WorkflowNode

Two options were considered for marking prompt nodes:

| Option                                 | Pros                                 | Cons                                                  |
|----------------------------------------|--------------------------------------|-------------------------------------------------------|
| Add `kind?: "team" \| "prompt"` to shared type | Semantically explicit; future-proof | Requires shared-type change, Mongoose schema change, migration for existing docs |
| Reuse `teamSlug === "__prompt__"`      | Zero schema change; natural "no team" encoding | Slight indirection; requires a helper to detect      |

Chose the sentinel approach because:
- It reuses a field whose existing invariant is "non-empty string" — the server schema doesn't validate it further
- No migration for existing DB documents
- Legacy code paths that look up a team by slug naturally produce "not found" for prompt nodes, which the runner change can then treat as "default runner" without branching on a new field
- If we later need per-kind behaviour beyond what a slug comparison gives us, adding an explicit `kind` field remains possible as a follow-up, with the sentinel as a migration helper

### 2. Permanent right panel with three tabs, not swap-on-state

The old Canvas showed `NodeConfigPanel` in edit mode and `ExecutionPanel` in run mode, mutually exclusive. This was identified as the #1 source of the "I lost my work" feeling: the panel the user was editing in disappeared the moment a run started.

The new design keeps a single panel with three tabs — `Config`, `Run`, `Live` — always mounted at the same width. Auto-tab-switching gives new users the right surface on first interaction; the `userPickedTab` flag preserves a manual choice so power users are not overridden.

Alternatives rejected:
- Floating draggable cards: maximum flexibility, but blocks canvas and adds z-index complexity
- Collapse to icon rail when not relevant: creates the same disappearing-content problem we're fixing
- Two separate side panels stacked vertically: halves vertical space, awkward for long forms

### 3. Save+Run merged into one primary CTA

Splitting save and run into two buttons made users do work that the app already knows how to sequence: "if dirty → save, then run". The merged button with state-dependent labelling (`Run` / `Save & Run` / `Running…`) removes a decision users didn't want to make.

The `useBlocker` dirty-state route-change dialog was deleted at the same time: between the inline dirty dot, the merged save-then-run action, and the retained `beforeunload` prompt for tab close, a nagging confirmation on every intra-app navigation added nothing.

### 4. Legacy routes stay, canonical routes redirect

Deep links like `/canvas/abc123` exist in the wild (docs, screenshots, Slack links). Rather than break them, the router redirects `/canvas/:id` → `/w/:id` while preserving the param. Legacy pages for Teams / Chains / Runs / Schedules stay at their original paths so this change can ship without regressing those flows; each will be migrated in its own change.

### 5. Graffiti, enhanced — not replaced

Three visual directions were considered with the user:
- Keep Graffiti and strengthen with motion + glow (chosen)
- Shift to a Linear/Arc-style minimalism (professional but loses identity)
- Glassmorphism overlay (showy but ergonomically worse)

The chosen path treats acid/cyan/magenta as first-class accent tokens, adds motion helpers (`--ease-spring`, `--ease-standard`), and layers subtle gradient overlays + glows on key interactive surfaces. No third-party UI framework was introduced.

## Risks / Trade-offs

- **Prompt nodes look runnable but aren't yet.** A user who creates a prompt-only workflow and tries to run it will encounter a failure from the runner not recognising the sentinel team. Mitigated for now by the Run tab's block-reason hints and a clear follow-up change (`execute-prompt-nodes`). If the gap is painful in practice, we can ship a friendlier "prompt nodes run server-side soon" inline hint in this change's tail commits.
- **Legacy tests reference an old panel layout.** Tests for `ExecutionPanel` and `NodeConfigPanel` still target the legacy components. They continue to fail at the same rate they did before this change — no new regressions — but they will become dead weight when those components are finally removed. Cleanup is scheduled with the next round to avoid churning them twice.
- **Two canvas variants (`WorkflowCanvas` and `WorkflowCanvasV2`) live in the tree.** The legacy `WorkflowCanvas` remains because the legacy `CanvasPage` at `/canvas-legacy` still mounts it. Both share `AgentNode` and `AgentEdge`. Once the legacy page is removed in a later change, `WorkflowCanvas` can be deleted too.

## Migration Plan

No data migration is required. Existing workflows render unchanged on the new Workflow page because their nodes have real `teamSlug` values and default to `agentNode`.

Deploy sequence:
1. Ship the new shell (this change) behind the canonical routes
2. Verify that bookmarks to `/canvas/:id` redirect cleanly and that previously-saved workflows open identically
3. When `execute-prompt-nodes` lands, prompt-only workflows also run correctly
4. When `redesign-activity-page` and `redesign-teams-page` land, the legacy routes can be removed in a cleanup change

## Open Questions

- Should the command palette be extended to allow opening specific workflows by fuzzy-matching their name? (Likely yes; deferred until the palette is proven in practice.)
- Should the rail-collapsed Node Library still show a count of available teams + prompts? (Considered; left out to keep the rail minimal. Revisit if users ask.)
