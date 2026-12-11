# Pigment — identity and interface refinement

Status: approved Pigment creative direction, implemented in shared application styles; DESIGN.md is the authoritative interface contract. Font licensing and rendered visual review remain outstanding.

## Intent

Pigment is a WordPress-native environment for inspecting, drafting, previewing and publishing native Global Styles and composing representative frames. It is not a general-purpose drawing tool or replacement for WordPress. The visual identity is modernist, precise and confident, contrasting a fluid mark with disciplined application geometry. The working interface recedes behind the user's actual website.

## Brand

- Display name: Pigment. Retain existing technical identifiers, plugin slug, namespaces, stores and routes until a separately scoped naming decision.
- Logomark: one continuous asymmetrical, solid pigment drop suggesting a P; no overlapping circles, gradient or internal detail. The approved visual board is the source of truth for the mark silhouette, wordmark proportions and graphic treatment. The [candidate vector](pigment-mark.svg) follows the primary lockup silhouette from that board using smoothed Bézier curves, rather than a new interpretation. Use the same silhouette in ultramarine, ink and white. Validate actual 16/20/24/32px rendering and optical alignment before finalising.
- Wordmark: capital P, bold Switzer, compact spacing; use a regular text lockup until final vector lettering is available. Do not trace AI-rendered text or construction diagrams as production assets.
- Switzer is preferred for both brand and UI. Confirm the ITF Free Font License permits public repository/plugin redistribution or obtain explicit permission before committing font files. Do not rely on a third-party font CDN. Keep the existing local system stack as the interim fallback; do not silently substitute a different permanent brand typeface.
- Brand copy candidate: “Design where your website lives.” Use oversized cropped forms and strong type on marketing surfaces, not editing chrome.

## Foundations

| Role | Value |
| --- | --- |
| Brand/primary action | #3030E8 |
| Ink | #101014 |
| Secondary text | #5B5F6B |
| Canvas | #F0F1F4 |
| Surface | #FFFFFF |
| Decorative divider | #D8DBE3 |
| Selected surface | #E8E8FF |
| Brand lilac | #C7C3D9 |

Ultramarine vs white contrast is approximately 7.74:1, vs selected surface 6.42:1. The decorative divider vs white is only 1.39:1 and must not be the sole visual boundary of an interactive control when contrast is required. Derive a stronger control border, neutral hover, primary hover/pressed and error/success tokens in the real component review. Do not treat all muted surfaces as disabled or convey state through colour alone.

Extend src/ui/foundations.css semantic tokens; use existing production styling and Storybook imports. Keep app colours and font inheritance separate from native BlockPreview, BlockCanvas and front-end iframe content. Use a 4px rhythm, 32px compact desktop targets where appropriate and 44px touch targets; prefer 4–6px control radii. Trial 13px body, 12px metadata, 14–16px panel headings at realistic densities; maintain tabular values. Verify actual font metrics before settling. No new design-system package or production build pipeline.

## Application and patterns

- Midnight navy (#0D1026) navigation with white text, solid ultramarine selection and no highlighted left border; light inspector and header. Use a subtle repeating wallpaper of small solid and outlined fluid marks on the canvas only, reusing the exact approved SVG silhouette. No dot grid. Lime (#D4F94B) is a small state indicator, not decoration. Preserve adjustable sidebars, collapse behaviour and mobile tabs.
- Header: clear named draft/published state, save state, preview site and explicit publish styles action, using real workflow and permissions. Keep draft management and compact sidebar visibility controls in the single main header. Do not add a separate collapse toolbar. Do not invent automatic saves or other capabilities not present.
- Left navigation: design system above frames, shared LayerRow/FrameSection, real labels and hierarchy. Distinguish active frame from selected object, pressed state and keyboard focus. Keep the labelled Add frame control next to the Frames heading. Preserve the existing hierarchy rather than inventing mockup-only navigation or token usage counts.
- Frame headers: existing editor/frontend two-option sliding segmented control; no invented third renderer. Retain focus/free canvas modes, pan, zoom and native frame rendering semantics.
- Inspector: selection-derived context, shared PropertyRow, inherited/not set/override provenance, progressive disclosure and explicit reset. Do not invent token-scale generation or usage tracking based on illustrative mockups.
- Components: neutral hover, clear active/selected and disabled states, visible independent focus, explicit foreground/background pairs in native WordPress controls and portals. Use existing icons and primitives. Preserve native keyboard behaviour.
- Publication: make draft versus live clear; preserve revision checks and explicit publish confirmation semantics. No behavioural changes are implied by this visual refresh.

## Implementation and review gate

1. Refine candidate SVG optical proportions and create monochrome lockups; resolve font licensing. Record final assets.
2. Introduce candidate brand foundations and representative application composition in Storybook using actual production components and synthetic fixture data. Adapt existing semantic tokens and shell CSS without duplicating production components; keep experimental direction reviewable.
3. Verify buttons, inputs, popovers, tree rows, tabs, renderer switches and property groups in all relevant states. Review desktop/mobile, focus, contrast, reduced motion and preview isolation.
4. Capture Playwright screenshots of representative composition and actual WordPress runtime. Run Impeccable critique/audit on a functioning stable target, not just static boards. Review results before declaring visual validation complete or approving screenshot baselines.
5. Promote the accepted visual implementation deliberately; preserve functionality, build system, native renderer and API contracts. Record preview URLs and test outcomes.

## Static critique limitations

Use the approved visual boards as the visual fidelity reference; do not simplify or reinterpret the identity during implementation without review. Generated boards are not exact font specimens, mathematical logo construction, accessibility validation or a literal feature specification. The second review used Impeccable's published critique and Operate guidance, without a running detector or independent assessments. No runtime quality claim or screenshot baseline approval follows from that review.
