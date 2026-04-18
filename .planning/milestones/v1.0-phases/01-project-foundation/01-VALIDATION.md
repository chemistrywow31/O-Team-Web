---
phase: 1
slug: project-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-23
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property               | Value                                                     |
| ---------------------- | --------------------------------------------------------- |
| **Framework**          | Vitest 3.x                                                |
| **Config file**        | vitest.workspace.ts (root) + per-package vitest.config.ts |
| **Quick run command**  | `npm test`                                                |
| **Full suite command** | `npm test -- --coverage`                                  |
| **Estimated runtime**  | ~5 seconds                                                |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test -- --coverage`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement | Test Type   | Automated Command         | File Exists | Status     |
| -------- | ---- | ---- | ----------- | ----------- | ------------------------- | ----------- | ---------- |
| 01-01-01 | 01   | 1    | FOUND-01    | build       | `npm run build`           | ❌ W0       | ⬜ pending |
| 01-01-02 | 01   | 1    | FOUND-06    | lint        | `npm run lint`            | ❌ W0       | ⬜ pending |
| 01-02-01 | 02   | 1    | FOUND-02    | unit        | `npm test -w shared`      | ❌ W0       | ⬜ pending |
| 01-03-01 | 03   | 2    | FOUND-03    | integration | `npm test -w server`      | ❌ W0       | ⬜ pending |
| 01-03-02 | 03   | 2    | FOUND-04    | integration | `npm test -w server`      | ❌ W0       | ⬜ pending |
| 01-03-03 | 03   | 2    | FOUND-05    | build       | `npm run build -w client` | ❌ W0       | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] `packages/shared/src/__tests__/types.test.ts` — verify type exports compile and are importable
- [ ] `packages/server/src/__tests__/health.test.ts` — health endpoint returns 200
- [ ] `packages/server/src/__tests__/database.test.ts` — Mongoose schema validates correctly
- [ ] `vitest.workspace.ts` — Vitest workspace config
- [ ] `packages/server/vitest.config.ts` — node environment
- [ ] `packages/client/vitest.config.ts` — jsdom environment

---

## Manual-Only Verifications

| Behavior                       | Requirement | Why Manual           | Test Instructions                                                                   |
| ------------------------------ | ----------- | -------------------- | ----------------------------------------------------------------------------------- |
| Vite dev server starts on 5174 | FOUND-05    | Dev server lifecycle | Run `npm run dev -w client`, verify http://localhost:5174 loads                     |
| Express server starts on 3000  | FOUND-04    | Server lifecycle     | Run `npm run dev -w server`, verify http://localhost:3001/api/v1/health returns 200 |
| Sidebar navigation works       | FOUND-05    | Browser interaction  | Navigate between /teams, /canvas, /runs and verify active state                     |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
