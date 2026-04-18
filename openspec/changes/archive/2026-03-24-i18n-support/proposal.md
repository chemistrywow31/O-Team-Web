## Why

O-Team targets bilingual users (Traditional Chinese and English). All UI text is currently hardcoded in English across ~40 component files. Adding i18n support enables language switching and lays the foundation for future locale additions.

## What Changes

- Integrate `react-i18next` + `i18next` as the i18n framework
- Extract all hardcoded UI strings from React components into translation JSON files
- Create translation files for `en` and `zh-TW` locales
- Add a language switcher UI in the app header/sidebar
- Detect browser language for initial locale selection with manual override

## Capabilities

### New Capabilities
- `i18n-framework`: i18next integration with React, translation file structure, language detection, and locale persistence
- `language-switcher`: UI component for switching between supported languages with persistence to localStorage

### Modified Capabilities

## Impact

- **Dependencies**: New packages `react-i18next`, `i18next`, `i18next-browser-languagedetector`
- **Frontend**: All ~40 component files updated to use `useTranslation()` hook instead of hardcoded strings
- **Bundle size**: Minimal — translation JSONs are small, i18next is lightweight (~40KB)
- **Testing**: Test utilities need `I18nextProvider` wrapper
