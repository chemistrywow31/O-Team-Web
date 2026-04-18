## ADDED Requirements

### Requirement: i18next initialization
The system SHALL initialize i18next with react-i18next bindings at application startup, before rendering any React components.

#### Scenario: App boots with i18n configured
- **WHEN** the application loads
- **THEN** i18next is initialized with `en` and `zh-TW` resources, fallback language `en`, and interpolation escaping disabled (React handles XSS)

### Requirement: All UI strings externalized
All user-visible strings in React components SHALL use the `useTranslation` hook's `t()` function instead of hardcoded text.

#### Scenario: Component renders translated text
- **WHEN** a component renders with locale set to `zh-TW`
- **THEN** all user-visible text displays in Traditional Chinese

#### Scenario: Component renders English text
- **WHEN** a component renders with locale set to `en`
- **THEN** all user-visible text displays in English

### Requirement: Translation key convention
Translation keys SHALL follow `{section}.{element}` dot-notation in camelCase, with a `common` namespace for shared strings.

#### Scenario: Shared string reuse
- **WHEN** multiple components need the same text (e.g., "Cancel", "Save", "Delete")
- **THEN** they use the same `common.*` key (e.g., `t("common.cancel")`)

### Requirement: Browser language detection
The system SHALL detect the user's browser language on first visit and select the closest supported locale.

#### Scenario: Browser language is zh-TW
- **WHEN** user visits for the first time with browser language `zh-TW`
- **THEN** the UI displays in Traditional Chinese

#### Scenario: Browser language is zh-CN
- **WHEN** user visits with browser language `zh-CN` (not exact match)
- **THEN** the system falls back to `zh-TW` (closest match)

#### Scenario: Browser language is unsupported
- **WHEN** user visits with browser language `ja` (not supported)
- **THEN** the system falls back to `en`

### Requirement: Locale persistence
The selected language SHALL be persisted to localStorage and restored on subsequent visits.

#### Scenario: User changes language and revisits
- **WHEN** user switches to `zh-TW` and reloads the page
- **THEN** the UI loads in `zh-TW` without re-detecting browser language

### Requirement: Translation coverage
Both `en` and `zh-TW` locale files SHALL contain translations for every key used in the application.

#### Scenario: Missing translation key
- **WHEN** a translation key exists in `en.json` but not in `zh-TW.json`
- **THEN** the system falls back to the English translation (no empty strings displayed)
