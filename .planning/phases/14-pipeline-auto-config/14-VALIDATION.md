---
phase: 14
slug: pipeline-auto-config
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-24
---

# Phase 14 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest 3.x |
| **Config file** | vitest.config.ts (root) |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run --reporter=verbose` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run --reporter=verbose`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 14-01-01 | 01 | 1 | prompt-config | unit | `npx vitest run command-assembler` | ❌ W0 | ⬜ pending |
| 14-01-02 | 01 | 1 | context-relay | unit | `npx vitest run context-relay` | ❌ W0 | ⬜ pending |
| 14-02-01 | 02 | 2 | prompt-config | integration | `npx vitest run workflow-runner` | ✅ | ⬜ pending |
| 14-02-02 | 02 | 2 | context-relay | integration | `npx vitest run workflow-runner` | ✅ | ⬜ pending |
| 14-03-01 | 03 | 3 | prompt-config | component | `npx vitest run NodeConfigPanel` | ❌ W0 | ⬜ pending |
| 14-03-02 | 03 | 3 | prompt-config | component | `npx vitest run RunControls` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/server/src/__tests__/command-assembler.test.ts` — stubs for command assembly
- [ ] `packages/server/src/__tests__/context-relay.test.ts` — stubs for context relay
- [ ] Existing vitest infrastructure covers component tests

*Existing infrastructure covers framework requirements.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Prompt textarea UX | prompt-config | Visual layout | Open canvas, drag team, verify prompt textarea is primary field |
| Advanced toggle reveal | prompt-config | Visual interaction | Click Advanced, verify hidden fields appear |
| Context relay e2e | context-relay | Requires running pipeline | Execute 2-node pipeline, verify output.md→input.md relay |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
