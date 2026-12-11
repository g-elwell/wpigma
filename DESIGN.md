# Pigment interface design system

Status: Pigment is the approved product identity and active interface direction. Rendered visual validation and individual regression baseline approval remain separate gates. See [brand reference](docs/design/PIGMENT.md).

## Direction

Pigment is a calm, canvas-first design environment inside WordPress. A midnight navy navigation panel and white inspector sit flush against a cool neutral workspace. All sidebar selections use the same subtle neutral highlight without a contrasting edge stripe. The canvas uses a subtle repeating SVG wallpaper of small solid and outlined approved fluid P marks, varied in scale and rotation; no dot grid. The ultramarine fluid P mark and compact bold wordmark provide identity; the application chrome stays restrained. Preserve functional density and let the edited artefact dominate. Figma inspires hierarchy, density and contextual controls, not a pixel-perfect clone. WordPress remains the component and capability foundation. Avoid decorative dashboards, excess cards, prominent borders, gradients and large headings. Let the canvas dominate. Navigation is confident and high contrast; editing controls and the canvas remain quiet.

## Foundations

The authoritative interface tokens are in `src/ui/foundations.css`. These are **not** the theme's design tokens. Scope application chrome separately from native block previews and front-end documents. Use semantic CSS variables for chrome, not ad hoc hex values or edited-theme presets. Rebind shared state tokens on the navigation surface; portals, inspector and theme previews retain their independent styling. The background artwork is CSS-only, stationary, non-interactive and never part of site content. Use native components directly when appropriate and extract WPigma-specific components only when they encode a repeated convention. Prefer simple composition over wrappers for every WordPress primitive. Keep the existing WP Scripts production pipeline and dependency extraction; Storybook is a separate development-only preview.

Use compact 32px desktop navigation/control targets where appropriate, 44px minimum for touch controls, readable labels, visible focus, explicit pressed/selected states and meaningful accessible names. Avoid colour as the sole status signal. Use the token scale for repeated spacing and radius. Keep canvas dimensions independent of zoom.

## Pigment contract

- Use a single desktop application header. Sidebar visibility toggles are in the header overflow View group, not beside the logo or in a separate menu bar. Preserve adjustable sidebar widths, collapse/reopen behaviour and keyboard access. Keep Add frame beside the Frames heading. At 900px and below hide desktop toggles and use the Layers/Canvas/Inspector tabs to show one panel at a time.
- 13px interface text, 12px metadata, 14px headings and 16px dialog titles. Switzer is preferred, with a local system sans-serif fallback until redistribution rights are confirmed. Do not bundle font binaries or use a third-party CDN without permission. Use tabular numerals for dimensions and zoom; align controls to a 4px spacing rhythm.
- Use ultramarine (#3030E8) for primary actions, meaningful selection and focus. Use neutral hover, explicit labels for status and warning/danger only where meaningful. Input boundaries and text must retain contrast; touch targets at least 44px in the mobile workspace. Avoid decorative motion.
- Use real consistent SVG icons, not Unicode substitutes. Native WordPress components provide semantics, keyboard and focus behaviour. Portal styling must match the application. Never apply native control overrides to theme frame content.
- `src/ui/foundations.css` defines semantic values; `src/ui/studio.css` applies shared component treatments after existing layout CSS. Storybook imports the exact same production styles. No alternate preview styling for the selected design language.

## Visual references

- [Figma UI3 design rationale](https://www.figma.com/blog/our-approach-to-designing-ui3/): hierarchy, contextual panels and canvas prominence.
- [WordPress design system](https://wordpress.org/design/): component conventions and accessibility.
- [WordPress components](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-components/): supported native React primitives.
- [Impeccable](https://impeccable.style/): Use its Operate, polish and craft-floor guidance for refinement; the approved Pigment brief takes precedence.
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

### Navigation and properties

Use the shared LayerRow and FrameSection for hierarchical navigation. Disclosure and selection are distinct native buttons; icons and indentation communicate hierarchy without decorative colour. PropertyRow separates the readable property label and explicit source (Inherited, Not set, Override) from the value. Reset is a labelled contextual action; complex JSON editing is progressively disclosed. Colour controls use the shared ColourField to display a literal or a resolved palette swatch, with an explicit missing-token state. Maintain keyboard and touch accessibility.

### Control state contract

Pigment owns button foreground and background pairs for default, hover, active, selected, disabled and keyboard focus states. Native WordPress button styles must not leak black backgrounds or WordPress blue into chrome. The accent is ultramarine (#3030E8); white text on solid primary buttons, dark ultramarine on pale selected light surfaces, white on neutral selected surfaces in the midnight navigation. Use lime only for actual saved-draft and full-site preview indicators, with textual/accessible meaning; never mark the active canvas preview separately in the layer list. Active preview and selected style target are independent. No highlighted left edges on buttons. Keep focus distinct from selection. Renderer controls use two persistent labels and a sliding selection indicator, with reduced-motion support. Keep app header, frame header and navigation content inset from edges; do not inject padding or colours into the actual theme preview.

### Colour selection

All WPigma editable solid-colour fields use `ColourField`, a controlled component in `src/ui`. Use native WordPress ColorPicker for the custom picker; the token list is keyed by slug, not colour value. A token selection emits `var:preset|color|slug` and a custom selection emits a literal CSS colour after explicit Apply. Opening the picker or switching modes does not create an override. A missing reference remains intact until the user makes a selection. The parent PropertyRow owns inheritance and reset; the field is not a second source of truth. Use inline literal-only mode for palette and duotone definitions, where references could be circular or unsupported. Do not change WordPress's native block editor controls, or treat gradients and composite CSS values as solid colours. Desktop uses a popover; mobile uses a native modal.

### Shared property fields

See [native property field audit](docs/design/field-audit.md). Resolve editor choice by mode and property path, never by null schema marker. Use native preset metadata and preserve slug references. Prefer closed choices where possible; custom CSS is explicit, validated and applied deliberately. Radius and spacing support uniform and individual values. Unknown or composite native shapes remain available through advanced JSON. Do not create overrides while opening, previewing or switching editor modes.

Preset selection is conditional on actual applicable theme tokens. Never fabricate convenience presets or show an empty token tab. When tokens are absent, expose the appropriate custom control directly. Fixed CSS keyword choices are not presets and remain available.

### Shared property fields

See [native property field audit](docs/design/field-audit.md). Resolve editor choice by mode and property path, never by null schema marker. Use native preset metadata and preserve slug references. Prefer closed choices where possible; custom CSS is explicit, validated and applied deliberately. Radius and spacing support uniform and individual values. Unknown or composite native shapes remain available through advanced JSON. Do not create overrides while opening, previewing or switching editor modes.

Preset selection is conditional on actual applicable theme tokens. Never fabricate convenience presets or show an empty token tab. When tokens are absent, expose the appropriate custom control directly. Fixed CSS keyword choices are not presets and remain available.

Numeric fields use a numeric input and unit selector by default; preserve existing expressions in an explicit CSS mode. Visual keyword controls complement native choices. Media selection must reuse the WordPress media library, with an explicit Apply step. Shadow layer manipulation is local until Apply; opening a visual editor must not discard an existing value.

### WordPress component-first controls

See [component-suite audit](docs/design/component-suite-audit.md). Use native WordPress controls as the interaction foundation, styled with Pigment chrome tokens. Adapters preserve the domain value contract; do not mechanically replace slug-aware or partial-override fields with lossy native value interfaces. Search and large entity selections use native SearchControl and ComboboxControl. Scope styling to app chrome and its portals.


## Design lifecycle header (proposed iteration)

The active theme and named design form a breadcrumb. Live and Draft are explicit lifecycle states, independent of selection. Save is the primary action for either target; saving Live writes native Global Styles. The design dropdown is anchored to the name and chevron only: theme and lifecycle status are static text. Its content is a name field with a visually hidden accessible label, a separated list of designs, and one New design action. Publish, Duplicate and Delete belong in overflow; publication shows the old and new live status before confirmation. View site and Preview site are distinct external actions. History and advanced actions belong in overflow. The exact brand mark is retained and optically sized; mobile hides the brand and stacks the breadcrumb without wrapping the application header. Both sidebars remain visible by default and can be independently hidden or restored through the desktop overflow View group. Mobile continues using panel tabs.

### Inspector navigation and disclosure

Tokens and Global sit above Frames without a visible design-system heading; retain the accessible navigation label. The Frames heading has no count and uses an icon-only, accessibly labelled plus action. Use consistent simple stroke icons, including a hash-style frame glyph. Global and selected blocks use the same Styles/Settings controls; elements without settings expose styles only. Preserve native scope and preset semantics. Frame and nested layer trees, token groups and property accordions start collapsed. Keep disclosure state in the editor session; selecting a frame or block never expands its ancestors, and searching properties temporarily reveals matching groups. A collapsed ancestor containing a selected element uses the same neutral highlight with an accessible description. Use semantic nested lists and independently named disclosure buttons linked to their controlled lists; leaves have no disclosure button. Keep token management as a separate inspector, not a third global tab.
