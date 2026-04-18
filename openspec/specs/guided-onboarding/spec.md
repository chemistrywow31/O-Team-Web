## Purpose

Provide a guided first-time experience with built-in demo teams, a sample workflow template, and a step-by-step onboarding flow so new users can quickly understand the system.

## Requirements

### Requirement: Built-in demo teams
The server SHALL ship with 3 bundled demo teams (Scout, Analyst, Advisor) stored as static assets. On first launch or when user triggers "Load Demo Teams", the server SHALL register these teams into the database and extract them to the data/teams directory. Each demo team SHALL have a CLAUDE.md defining its role and capabilities.

#### Scenario: First launch with no teams
- **WHEN** the server starts and the teams collection is empty
- **THEN** the system auto-registers the 3 demo teams
- **AND** they appear in the team library panel

#### Scenario: User manually loads demo teams
- **WHEN** user clicks "Load Demo Teams" in the teams page or onboarding flow
- **THEN** the system registers demo teams that don't already exist (idempotent)
- **AND** shows a success toast with team count

### Requirement: Sample workflow template
The system SHALL include a pre-built "Quick Insight" workflow template using the 3 demo teams in sequence: Scout (auto) -> Analyst (auto) -> Advisor (gate). The template SHALL include pre-written prompts for each node. The template SHALL be auto-created when demo teams are loaded.

#### Scenario: Demo workflow created with teams
- **WHEN** demo teams are loaded successfully
- **THEN** a "Quick Insight" workflow template is created with 3 nodes connected in sequence
- **AND** each node has a pre-written prompt matching its team's capabilities

### Requirement: First-time onboarding flow
The system SHALL detect first-time users (no teams and no workflows in database) and show a guided onboarding overlay. The onboarding SHALL walk through: (1) Welcome + concept explanation, (2) Load demo teams, (3) Open sample workflow on canvas, (4) Explain canvas controls, (5) Run the pipeline with a user-provided topic. The user SHALL be able to skip onboarding at any step.

#### Scenario: First-time user sees onboarding
- **WHEN** user opens the app for the first time (0 teams, 0 workflows)
- **THEN** a modal/overlay appears with a welcome message and "Get Started" / "Skip" buttons

#### Scenario: User completes onboarding
- **WHEN** user follows all onboarding steps through to running the demo pipeline
- **THEN** the onboarding flag is set in localStorage so it does not appear again
- **AND** user has a working run they can observe

#### Scenario: User skips onboarding
- **WHEN** user clicks "Skip" at any step
- **THEN** the onboarding closes immediately
- **AND** the skip is recorded so onboarding does not re-appear

### Requirement: Onboarding detection API
The server SHALL provide `GET /api/v1/config/onboarding-status` returning `{ needsOnboarding: boolean, teamCount: number, workflowCount: number }`. The client uses this to decide whether to show the onboarding flow.

#### Scenario: Fresh install
- **WHEN** client calls onboarding-status on a fresh install
- **THEN** server returns `{ needsOnboarding: true, teamCount: 0, workflowCount: 0 }`
