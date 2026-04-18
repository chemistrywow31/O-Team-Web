---
name: graffiti-design-system
description: Street Graffiti / Urban Zine visual design system with color palette, typography, and CSS animations for O-Team
metadata:
  author: o-team
  version: "1.0"
  stack: "CSS custom properties, Google Fonts (Bebas Neue, JetBrains Mono, Inter)"
---

# Graffiti Design System Skill

Street Graffiti / Urban Zine visual language for O-Team.

## Color Palette

| Role | Name | Hex | Usage |
|------|------|-----|-------|
| Background | Asphalt | `#0D0D0D` | Global background |
| Surface | Dark Concrete | `#1A1A1A` | Cards, Panel backgrounds |
| Border | Rust | `#2E2E2E` | Default borders |
| Primary | Acid Yellow-Green | `#C8FF00` | RUNNING state, CTA buttons, cursor |
| Accent 1 | Neon Magenta | `#FF2D78` | ERROR state, PAUSED state, delete |
| Accent 2 | Electric Cyan | `#00E5FF` | COMPLETE state, links, hover |
| Accent 3 | Spray Orange | `#FF6B00` | CHECKING state, warnings |
| Text Primary | Off-White | `#E0E0E0` | Main text |
| Text Secondary | Gravel | `#888888` | Secondary text, labels |

## Typography

| Purpose | Font | Weight | Size |
|---------|------|--------|------|
| Headings, node labels | Bebas Neue | 400 | 20-32px |
| Code, Terminal | JetBrains Mono | 400/500 | 13-14px |
| Body, UI text | Inter | 400/500 | 13-15px |

Load via Google Fonts CDN: Bebas Neue, JetBrains Mono, Inter.

## CSS Custom Properties

```css
:root {
  /* Colors */
  --color-asphalt: #0D0D0D;
  --color-concrete: #1A1A1A;
  --color-rust: #2E2E2E;
  --color-acid: #C8FF00;
  --color-magenta: #FF2D78;
  --color-cyan: #00E5FF;
  --color-orange: #FF6B00;
  --color-text: #E0E0E0;
  --color-text-secondary: #888888;

  /* Typography */
  --font-heading: 'Bebas Neue', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
  --font-body: 'Inter', sans-serif;
}
```

## Node State Animations

```css
/* RUNNING: slight jitter */
@keyframes jitter {
  0%   { transform: translate(0, 0) rotate(0deg); }
  25%  { transform: translate(1px, -1px) rotate(0.3deg); }
  50%  { transform: translate(-1px, 1px) rotate(-0.3deg); }
  75%  { transform: translate(1px, 1px) rotate(0.2deg); }
  100% { transform: translate(0, 0) rotate(0deg); }
}

/* PAUSED_FOR_REVIEW: Magenta pulse glow */
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 6px #FF2D78; }
  50%       { box-shadow: 0 0 18px #FF2D78, 0 0 32px #FF2D7844; }
}

/* Accessibility: disable all animations */
@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}
```

## Layout Specifications

### Sidebar

- Width: 64px, icon-only, fixed left
- Navigation: /teams (group icon), /canvas (node graph icon), /runs (clock icon)

### Panels

| Panel | Width/Height | Behavior |
|-------|-------------|----------|
| TeamLibraryPanel | 220px, resizable | Left side, Builder Mode |
| NodeConfigPanel | 320px | Right float overlay, slide-in |
| TeamDetailPanel | 360px | Right slide-in, TeamsPage |
| ExecutionPanel | 40vh, resizable (20-70vh) | Bottom, Execution Mode |

### Responsive Targets

Desktop only: 1280px, 1440px, 1920px — no mobile breakpoints required.

## Toast / Notification

- Position: bottom-right, max 3 simultaneous
- `success`: autoDismiss 3000ms
- `error`: autoDismiss: false, manual close
- `info`/`warning`: autoDismiss 5000ms
- Socket disconnect: full-width top banner (not toast), text "Connection lost, reconnecting...", auto-dismiss on reconnect

## Socket Disconnect Banner

Full-width fixed top banner during disconnection:
- Background: `--color-orange`
- Text: "Connection lost, reconnecting..."
- Auto-hide on reconnect success

## Anti-Patterns

- Never use colors outside the defined palette
- Never skip `prefers-reduced-motion` support for animations
- Never use emoji or rounded/friendly UI elements — maintain graffiti edge
- Never mix font families outside the 3 defined fonts
- Never target mobile breakpoints — this is a desktop tool
