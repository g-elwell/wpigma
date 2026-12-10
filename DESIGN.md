# WPigma interface design system

Status: initial direction; visual approval is required before treating a screenshot as a baseline.

## Direction

A professional canvas-first design environment inside WordPress. Figma inspires hierarchy, density and contextual controls, not a pixel-perfect clone. WordPress remains the component and capability foundation. Avoid decorative dashboards, excess cards, prominent borders, gradients and large headings. Let the canvas dominate. Panels should be neutral, predictable and quiet.

## Foundations

The authoritative interface tokens are in `src/ui/foundations.css`. These are **not** the theme's design tokens. Scope application chrome separately from native block previews and front-end documents. Use semantic CSS variables for chrome, not ad hoc hex values or edited-theme presets. Use native components directly when appropriate and extract WPigma-specific components only when they encode a repeated convention. Prefer simple composition over wrappers for every WordPress primitive. Keep the existing WP Scripts production pipeline and dependency extraction; Storybook is a separate development-only preview.

Use compact 30px desktop navigation/control targets where appropriate, 44px minimum for touch controls, readable labels, visible focus, explicit pressed/selected states and meaningful accessible names. Avoid colour as the sole status signal. Use the token scale for repeated spacing and radius. Keep canvas dimensions independent of zoom.

## Visual references

- [Figma UI3 design rationale](https://www.figma.com/blog/our-approach-to-designing-ui3/): hierarchy, contextual panels and canvas prominence.
- [WordPress design system](https://wordpress.org/design/): component conventions and accessibility.
- [WordPress components](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-components/): supported native React primitives.
- [Impeccable](https://impeccable.style/): optional design critique guidance; subordinate to this document.
- [WordPress agent skills](https://github.com/WordPress/agent-skills): consult the WP design system skill as applicable.

Capture and annotate specific external references under docs/design/references before copying a pattern. Record what to adopt and what to avoid. Do not reproduce third-party branding.

## Workflow

1. Read this guide and discover production components and stories.
2. Reuse or extend a shared component/pattern. Add a story using that real implementation; use synthetic fixture data only.
3. Render relevant desktop/mobile states and inspect screenshots before declaring the work complete. Validate selection, keyboard focus, error/disabled/empty states as applicable.
4. Record comparison screenshots and the preview URL in the PR. Keep experimental variants separate from production until approved.
5. Approve screenshot baselines explicitly; never regenerate snapshots to conceal a regression. Baselines should be produced on the same browser/OS as CI.
6. Test functional changes in actual WordPress as well. A fixture layout is not evidence of native rendering parity.

See [review tooling](docs/design/README.md).
