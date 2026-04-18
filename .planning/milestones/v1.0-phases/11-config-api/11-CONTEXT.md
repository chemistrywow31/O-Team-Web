# Phase 11: Config & API Hardening - Context

**Gathered:** 2026-03-24
**Status:** Ready for planning
**Source:** OpenSpec artifacts (phase-11-config-api)

<domain>
## Phase Boundary

Phase 11 delivers runtime configuration management and API hardening: GET/PUT /config endpoints with sensitive value redaction, API key resolution (env > config.json, never in responses/logs), unified ErrorResponse format across all APIs, express-validator on all endpoints, and optional X-API-Key authentication middleware.

</domain>

<decisions>
## Implementation Decisions

### Config API
- GET /api/v1/config — returns ConfigResponse with apiKeyConfigured (boolean, not actual key)
- PUT /api/v1/config — partial update, persisted to DATA_ROOT/config.json
- ConfigResponse: { dataRoot, uploadMaxMb, defaultTimeoutSeconds, apiKeyConfigured, autoCleanupDays }

### API Key Management
- Priority: env ANTHROPIC_API_KEY > config.json apiKey
- resolvedApiKey() function
- Key NEVER in API responses, log files, or WebSocket events
- Optional X-API-Key header auth when API_KEY env var is set

### Error Response Format
- Unified: { error: string (UPPER_SNAKE_CASE), message: string, details?: unknown }
- Standardized error codes across all endpoints
- Global error handler upgrade (no stack traces in production)

### Input Validation
- express-validator on all REST endpoints (already partially done, audit and complete)
- Standard rules: name max 200, gitUrl https only, localPath absolute, timeoutSeconds 60-86400, message max 10000

### Claude's Discretion
- config.json file locking strategy
- Validation error formatting details
- Health endpoint auth exemption

</decisions>

<canonical_refs>
## Canonical References

### OpenSpec Specs
- `openspec/changes/phase-11-config-api/proposal.md`
- `openspec/changes/phase-11-config-api/design.md`
- `openspec/changes/phase-11-config-api/specs/config-api/spec.md`
- `openspec/changes/phase-11-config-api/specs/api-key-management/spec.md`
- `openspec/changes/phase-11-config-api/specs/error-response-format/spec.md`
- `openspec/changes/phase-11-config-api/specs/input-validation/spec.md`

### Technical Spec
- `o-team-technical-spec.md` — Section 5.7 (Config API), Section 11.1 (API Key), Section 5.3 (Error Response)

### Existing Implementation
- `packages/server/src/middleware/error-handler.ts` — Upgrade to unified format
- `packages/server/src/config/env.ts` — Add resolvedApiKey
- `packages/server/src/api/*.router.ts` — Audit validation coverage

</canonical_refs>

<deferred>
## Deferred Ideas
- OS keychain encryption (v2 - FEAT-05)
- Multi-user auth (v2 - MULT-01)

</deferred>

---

*Phase: 11-config-api*
*Context gathered: 2026-03-24 via OpenSpec artifacts*
