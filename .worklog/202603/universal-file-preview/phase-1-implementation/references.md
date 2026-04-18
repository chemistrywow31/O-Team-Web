# References

## Internal Files Consulted

- `packages/server/src/services/file-service.ts` — Static FileService class with scanDirectory, detectMimeType, getEncoding, readWorkspaceFile methods
- `packages/server/src/api/workspace.router.ts` — Existing workspace router pattern for run-scoped file browsing
- `packages/server/src/api/index.ts` — How routers are mounted under /api/v1
- `packages/server/src/app.ts` — App setup; all routes go via apiRouter under /api/v1
- `packages/server/src/models/team.model.ts` — TeamModel with fsPath field
- `packages/server/src/config.ts` — config.dataRoot for path security validation
- `packages/server/src/__tests__/workspace-router.test.ts` — Test patterns for router testing with supertest
- `packages/client/src/lib/workspace-api.ts` — fetchWorkspaceTree, fetchWorkspaceFile pattern
- `packages/client/src/components/workspace/WorkspaceViewer.tsx` — Current runId-only props, dual-pane layout
- `packages/client/src/components/workspace/FilePreview.tsx` — Current runId+filePath props
- `packages/client/src/components/canvas/NodeConfigPanel.tsx` — Panel structure, accesses node via workflowStore
- `packages/client/src/pages/CanvasPage.tsx` — isExecutionMode logic, NodeConfigPanel rendering
- `packages/shared/src/types/workflow.ts` — WorkflowNode has teamId, teamSlug fields
- `packages/shared/src/types/team.ts` — Team type with fsPath
- `packages/client/src/stores/teamStore.ts` — teams[] state with Team objects (includes fsPath)
- `packages/client/src/i18n/en.json` — Existing i18n keys
- `packages/client/src/i18n/zh-TW.json` — Existing zh-TW translations
