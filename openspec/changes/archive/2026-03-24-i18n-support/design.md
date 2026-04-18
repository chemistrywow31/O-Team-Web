## Context

O-Team's frontend has ~40 React component files with hardcoded English strings. The app is a single-user local tool used by bilingual (Chinese/English) developers. There is no existing i18n infrastructure.

## Goals / Non-Goals

**Goals:**
- All user-visible strings externalized to translation JSON files
- Support `en` and `zh-TW` locales
- Language switcher accessible from sidebar
- Browser language auto-detection on first visit
- User preference persisted to localStorage

**Non-Goals:**
- Server-side i18n (API error messages stay in English — they are developer-facing)
- RTL language support
- Pluralization rules beyond simple count-based (no complex ICU message format)
- Dynamic locale loading (both locales bundled statically — only 2 languages, small payload)

## Decisions

### 1. Framework: react-i18next

**Decision**: Use `react-i18next` with `i18next` core and `i18next-browser-languagedetector`.

**Why**: De facto standard for React i18n. Hooks-based API (`useTranslation`) fits the functional component codebase. Browser language detector handles auto-detection. Well-maintained, small bundle.

**Alternatives considered**:
- `react-intl` (FormatJS) — heavier, ICU-focused, over-engineered for 2 locales
- Custom solution — unnecessary when a mature library exists

### 2. Translation file structure: namespaced flat JSON

**Decision**: One JSON file per locale, organized by component/feature namespace using dot notation.

```
packages/client/src/i18n/
├── index.ts          # i18next init config
├── en.json           # English translations
└── zh-TW.json        # Traditional Chinese translations
```

Key structure: `"section.key": "value"` flat format (e.g., `"teams.uploadTitle": "Import Team"`).

**Why**: Flat keys with dot-separated namespaces are simpler than nested objects — easier to search, diff, and maintain. Single file per locale keeps translation context together.

**Alternatives considered**:
- Nested JSON by feature — harder to grep, merge conflicts more likely
- One file per component — too fragmented for ~40 components

### 3. Translation key convention

**Decision**: Keys follow `{page|component}.{element}` pattern in camelCase.

Examples:
- `teams.uploadTitle` → "Import Team"
- `canvas.runButton` → "Start Run"
- `common.cancel` → "Cancel"
- `common.save` → "Save"

**Why**: Predictable, searchable pattern. `common.*` namespace for shared UI strings avoids duplication.

### 4. Language switcher location: sidebar footer

**Decision**: Add a compact language toggle (EN / 中) in the sidebar, near the bottom.

**Why**: Always accessible regardless of current page. Sidebar is already the primary navigation element. A footer position avoids cluttering the main nav.

### 5. Persistence: localStorage

**Decision**: Store selected language in `localStorage` key `i18n-lang`. On app load: check localStorage → browser language → fallback to `en`.

**Why**: Simplest persistence for a single-user local app. No backend changes needed.

## Risks / Trade-offs

- **[Migration effort]** ~40 files need string extraction — Mitigation: Mechanical process, can be done file-by-file. No logic changes, just wrapping strings with `t()`.
- **[Test updates]** Existing tests reference English strings — Mitigation: Wrap test renders with `I18nextProvider`. Tests continue matching English strings since that's the default locale.
- **[Translation quality]** zh-TW translations need native speaker review — Mitigation: User is a native Chinese speaker and can iterate on translations.
