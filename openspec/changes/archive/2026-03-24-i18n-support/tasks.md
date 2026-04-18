## 1. i18n Framework Setup

- [ ] 1.1 Install dependencies: `react-i18next`, `i18next`, `i18next-browser-languagedetector` in `packages/client`
- [ ] 1.2 Create `packages/client/src/i18n/index.ts` — i18next init with `en` and `zh-TW` resources, browser language detector, localStorage persistence, fallback to `en`
- [ ] 1.3 Create `packages/client/src/i18n/en.json` — English translation file with all UI strings organized by `section.key` convention
- [ ] 1.4 Create `packages/client/src/i18n/zh-TW.json` — Traditional Chinese translation file with matching keys
- [ ] 1.5 Import i18n init in `packages/client/src/main.tsx` before React render

## 2. String Extraction — Core Layout

- [ ] 2.1 Extract strings from `Sidebar.tsx`, `App.tsx` — navigation labels, page titles
- [ ] 2.2 Extract strings from `ToastItem.tsx` — toast messages

## 3. String Extraction — Teams

- [ ] 3.1 Extract strings from `TeamUploadDialog.tsx` — tab labels, form labels, buttons, error messages
- [ ] 3.2 Extract strings from `TeamCard.tsx`, `TeamDetailPanel.tsx` — team info labels, actions
- [ ] 3.3 Extract strings from `TeamLibraryPanel.tsx` — search placeholder, section headers

## 4. String Extraction — Canvas

- [ ] 4.1 Extract strings from `WorkflowCanvas.tsx`, `Toolbar.tsx`, `RunControls.tsx` — toolbar buttons, run controls
- [ ] 4.2 Extract strings from `NodeConfigPanel.tsx`, `KeyValueEditor.tsx`, `TagInput.tsx` — form labels, placeholders
- [ ] 4.3 Extract strings from `AgentNode.tsx`, `NameDialog.tsx` — node labels, dialog text

## 5. String Extraction — Execution & Runs

- [ ] 5.1 Extract strings from `ExecutionPanel.tsx`, `TerminalTab.tsx`, `CancelButton.tsx`, `NodeActions.tsx` — panel headers, action buttons, status text
- [ ] 5.2 Extract strings from `NodeStateList.tsx`, `RunListFilter.tsx`, `RunListPagination.tsx` — state labels, filter options, pagination text

## 6. String Extraction — Workspace & Chat

- [ ] 6.1 Extract strings from `WorkspaceViewer.tsx`, `FilePreview.tsx` — viewer labels, preview messages
- [ ] 6.2 Extract strings from `ChatInput.tsx`, `ChatBubble.tsx` — chat placeholders, message labels

## 7. Language Switcher

- [ ] 7.1 Create `packages/client/src/components/LanguageSwitcher.tsx` — compact EN/中 toggle component
- [ ] 7.2 Create `packages/client/src/components/LanguageSwitcher.css` — styling matching graffiti theme
- [ ] 7.3 Integrate `LanguageSwitcher` into `Sidebar.tsx` at sidebar footer position

## 8. Testing

- [ ] 8.1 Create i18n test helper — wrapper with `I18nextProvider` for component tests
- [ ] 8.2 Verify existing tests pass with i18n provider wrapper
- [ ] 8.3 Write test for `LanguageSwitcher` — toggle between locales, verify localStorage persistence
