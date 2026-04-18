## ADDED Requirements

### Requirement: Vite React application

The client SHALL be a React 18 application built with Vite 6.x. The Vite config SHALL include a proxy for `/api` requests to the Express server (http://localhost:3001) during development.

#### Scenario: Dev server starts with proxy

- **WHEN** running `npm run dev -w client`
- **THEN** Vite dev server starts on port 5174 and proxies `/api/*` requests to localhost:3001

### Requirement: React Router routes

The client SHALL use react-router-dom 6.x with the following routes: `/` redirects to `/teams`, `/teams` renders TeamsPage, `/canvas` and `/canvas/:workflowId` render CanvasPage, `/runs` and `/runs/:runId` render RunsPage.

#### Scenario: Root path redirects to teams

- **WHEN** navigating to `/`
- **THEN** the browser redirects to `/teams`

#### Scenario: Canvas route with workflow ID

- **WHEN** navigating to `/canvas/abc123`
- **THEN** CanvasPage renders with workflowId parameter available

### Requirement: Sidebar layout

The client SHALL render a fixed-position sidebar (64px wide, icon-only) on the left side of every page. The sidebar SHALL contain navigation icons for /teams (group icon), /canvas (node graph icon), and /runs (clock icon). The active route SHALL be visually highlighted.

#### Scenario: Sidebar highlights active route

- **WHEN** user is on the /teams page
- **THEN** the teams icon in the sidebar is visually highlighted with the accent color

### Requirement: Zustand store shells

The client SHALL define 4 Zustand 5.x stores with their TypeScript interfaces but minimal initial implementation: `teamStore` (teams, selectedTeamId), `workflowStore` (currentWorkflow, isDirty), `runStore` (activeRun, runs), `uiStore` (selectedNodeId, executionPanelHeight, libraryPanelWidth, activeTab, toasts).

#### Scenario: Store is importable and functional

- **WHEN** a component imports and uses `useTeamStore()`
- **THEN** the store provides typed state and setter functions

### Requirement: Graffiti CSS foundation

The client SHALL define CSS custom properties for the Graffiti design system: colors (--color-asphalt: #0D0D0D, --color-concrete: #1A1A1A, --color-rust: #2E2E2E, --color-acid: #C8FF00, --color-magenta: #FF2D78, --color-cyan: #00E5FF, --color-orange: #FF6B00, --color-text: #E0E0E0, --color-text-secondary: #888888) and font families (--font-heading: 'Bebas Neue', --font-mono: 'JetBrains Mono', --font-body: 'Inter'). Google Fonts SHALL be loaded for Bebas Neue, JetBrains Mono, and Inter.

#### Scenario: CSS variables available globally

- **WHEN** any component uses `var(--color-acid)`
- **THEN** the value resolves to #C8FF00

#### Scenario: Google Fonts loaded

- **WHEN** the client loads in the browser
- **THEN** Bebas Neue, JetBrains Mono, and Inter fonts are available

### Requirement: Placeholder page components

The client SHALL render placeholder components for TeamsPage, CanvasPage, and RunsPage. Each placeholder SHALL display the page name and confirm the route is working.

#### Scenario: Teams page renders placeholder

- **WHEN** navigating to /teams
- **THEN** a placeholder component renders with text identifying it as the Teams page
