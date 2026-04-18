## ADDED Requirements

### Requirement: Language switcher in sidebar
The application SHALL display a language toggle in the sidebar that allows switching between supported languages.

#### Scenario: Switch from English to Chinese
- **WHEN** user clicks the language toggle while current locale is `en`
- **THEN** all UI text immediately switches to Traditional Chinese without page reload

#### Scenario: Switch from Chinese to English
- **WHEN** user clicks the language toggle while current locale is `zh-TW`
- **THEN** all UI text immediately switches to English without page reload

### Requirement: Current language indicator
The language switcher SHALL clearly indicate the currently active language.

#### Scenario: English is active
- **WHEN** current locale is `en`
- **THEN** the switcher shows "EN" as active and "中" as inactive

#### Scenario: Chinese is active
- **WHEN** current locale is `zh-TW`
- **THEN** the switcher shows "中" as active and "EN" as inactive

### Requirement: Language change persisted
When the user switches language via the switcher, the selection SHALL be saved to localStorage immediately.

#### Scenario: Language persisted on switch
- **WHEN** user switches language via the toggle
- **THEN** `localStorage` key `i18n-lang` is updated to the new locale code
