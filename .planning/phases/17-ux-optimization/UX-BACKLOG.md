# UX Optimization Backlog

Items identified during the UX evaluation (2026-03-26) that are NOT included in the Sprint 1-4 plans. Recorded here for future consideration.

---

## B1: Mobile / Responsive Adaptation

**Severity**: P2
**Category**: Responsive Design
**Current State**: No viewport-based breakpoints. Fixed 64px sidebar + margin layout. Touch targets under 44px. Resize handles only 10px wide.

**What to do**:
- Add breakpoints for tablet (768px) and mobile (480px)
- Increase touch targets to minimum 44x44px
- Collapse sidebar to bottom tab bar on mobile
- Adjust font sizes, padding, and gaps for small screens
- Make resize handles wider on touch devices (min 24px)

**Estimated Effort**: Large (1-2 days)

---

## B2: CSS Methodology Standardization

**Severity**: P3
**Category**: Code Quality
**Current State**: 50% CSS Modules, 50% regular CSS files. Inconsistent approach confuses contributors.

**What to do**:
- Decide on one approach (recommend CSS Modules for isolation)
- Migrate remaining regular CSS files to CSS Modules incrementally
- Document the convention in CLAUDE.md or CONTRIBUTING.md

**Estimated Effort**: Large (4-8 hours, phased migration)

---

## B3: API Request Timeout

**Severity**: P2
**Category**: Network Resilience
**Current State**: `api-client.ts` uses bare `fetch()` with no timeout. On slow networks, requests may hang indefinitely.

**What to do**:
- Add `AbortController` with configurable timeout (default 30s) to `apiClient`
- Show timeout-specific error message in toast
- Add retry logic for idempotent GET requests (1 retry after timeout)

**Estimated Effort**: Small (1-2 hours)

---

## B4: Accessibility (ARIA) Improvements

**Severity**: P2
**Category**: Accessibility
**Current State**: Good foundations (focus outlines, aria-labels on nav). Gaps in loading states, error messages, and dynamic content.

**What to do**:
- Add `role="status"` and `aria-live="polite"` to all loading indicators
- Add `role="alert"` to error messages
- Add `aria-busy="true"` to containers while loading
- Ensure all icon-only buttons have aria-label
- Add skip-to-content link for keyboard navigation
- Audit color contrast for secondary text (#888 on #1a1a1a = 4.8:1, just meets AA for normal text but fails for large text)

**Estimated Effort**: Medium (3-4 hours)

---

## B5: Workflow Browser Search & Filter

**Severity**: P3
**Category**: Feature Gap
**Current State**: WorkflowBrowserPanel shows a flat list of workflows. No search, no sort options.

**What to do**:
- Add search input at top of workflow list (filter by name, client-side)
- Add sort toggle: most recent / alphabetical
- Show workflow metadata (node count, last run date) in list items

**Estimated Effort**: Small (2-3 hours)

---

## B6: Multi-State Run Filtering

**Severity**: P3
**Category**: Feature Gap
**Current State**: RunListFilter only allows single state selection. Can't filter "all failed + cancelled".

**What to do**:
- Convert dropdown to multi-select checkboxes or chip-based filter
- Update API query to accept comma-separated state values
- Add "Clear filters" button

**Estimated Effort**: Small (2-3 hours)

---

## B7: Dashboard → Canvas Navigation Edge Case

**Severity**: P2
**Category**: Data Integrity
**Current State**: Clicking a DashboardRunCard navigates to `/canvas/:workflowId` to resume monitoring. But if the workflow was edited or deleted since the run started, the loaded canvas won't match the running pipeline.

**What to do**:
- Use `workflowSnapshot` from the Run model instead of live workflow
- Or show a warning banner: "This workflow has been modified since this run started"
- Disable editing while viewing an active run's canvas

**Estimated Effort**: Medium (3-4 hours)

---

## B8: Recently Completed Run Summary Info

**Severity**: P3
**Category**: Information Display
**Current State**: Recently completed runs on Dashboard show minimal info. Missing duration, cost, success/fail at a glance.

**What to do**:
- Add duration (e.g., "2m 34s"), total cost, and node pass/fail count to RunListItem
- Color-code by final state (green for COMPLETE, red for ERROR, grey for CANCELLED)
- Show run's taskName if available

**Estimated Effort**: Small (1-2 hours)

---

## B9: Offline / Stale Data Indicators

**Severity**: P3
**Category**: Network Resilience
**Current State**: No indication of data freshness. If user navigates away and back, data may be stale from prior fetch.

**What to do**:
- Track `lastFetchedAt` in stores
- Show "Last updated X minutes ago" in list headers when data is >2 min old
- Add manual refresh button to RunList and Dashboard
- Consider SWR-style background refetching

**Estimated Effort**: Medium (3-4 hours)

---

## B10: Auth Error Handling (401)

**Severity**: P2
**Category**: Error Handling
**Current State**: No special handling for 401 responses. If auth is added in future, no re-auth flow exists.

**What to do**:
- Add 401 interceptor in `api-client.ts`
- Redirect to login page or show re-auth modal
- Clear stale tokens from localStorage

**Note**: Only relevant if/when authentication is added. Low priority until then.

**Estimated Effort**: Medium (2-3 hours, when auth is implemented)

---

## B11: Button / Input Style Normalization

**Severity**: P3
**Category**: Design Consistency
**Current State**: Button padding varies (6px 14px vs 5px 12px). Border-radius inconsistent (4px/6px/8px). Font sizes (11px/12px/13px) used interchangeably.

**What to do**:
- Create shared button classes: `.btn`, `.btn--primary`, `.btn--secondary`, `.btn--danger`, `.btn--ghost`
- Standardize border-radius: 4px for buttons/inputs, 8px for cards/panels
- Standardize font sizes: 11px (micro label), 13px (meta), 14px (body)
- Document in a lightweight style guide

**Estimated Effort**: Medium (3-4 hours)

---

## Priority Matrix

| Item | Severity | Effort | Impact | Recommended Timing |
|------|----------|--------|--------|-------------------|
| B3: API Timeout | P2 | Small | Prevents hang UX | After Sprint 1 |
| B7: Dashboard Nav Edge | P2 | Medium | Prevents data confusion | After Sprint 2 |
| B4: ARIA Improvements | P2 | Medium | Accessibility compliance | After Sprint 2 |
| B1: Mobile Responsive | P2 | Large | Expands audience | After Sprint 4 |
| B8: Run Summary Info | P3 | Small | Quick info density win | Anytime |
| B5: Workflow Search | P3 | Small | Scales with usage | Anytime |
| B6: Multi-State Filter | P3 | Small | Power user efficiency | Anytime |
| B9: Stale Data | P3 | Medium | Data trust | After Sprint 1 |
| B11: Style Normalize | P3 | Medium | Design consistency | After Sprint 4 |
| B2: CSS Standards | P3 | Large | Developer experience | Long-term |
| B10: Auth 401 | P2 | Medium | Future-proofing | When auth added |
