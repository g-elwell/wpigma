# Design review

Run `pnpm install --frozen-lockfile` with Node 22, then `pnpm run design:dev` for Storybook at port 6006; open /review/ for the mobile-first gallery. The gallery discovers Storybook's story index automatically and uses design/public/manifest.json for intentional desktop/mobile viewport dimensions. Clicking a card opens a fixed-viewport interactive viewer with Fit and 100% zoom, plus a responsive preview link; it does not claim that the desktop editor itself is a mobile UI.

For a static build run `pnpm run design:build` then `pnpm run design:serve`. Vercel builds the static site using vercel.json; the gallery is /review/ and Storybook is /. Git-linked previews deploy per branch when connected; use synthetic fixtures only, never authenticated site data, credentials or customer screenshots. Production is main.

For screenshot review install Chromium with `pnpm exec playwright install chromium`, then `pnpm run design:test`. CI uploads the static build and screenshots under the design-review artifact. The manifest supplies capture dimensions. The tests cover real navigation, token inspector interaction and the mobile gallery. Visual regression comparisons activate when an approved baseline exists in design/baselines. Generate or update those only after review with `pnpm run design:approve` and commit the resulting PNGs. CI uses Linux Chromium; avoid mixing platform baselines.

Shared production components live in src/ui. The story layout uses the real shared shell pieces and real Inspector with synthetic theme data. The example canvas is intentionally a fixture; it does not run native BlockPreview, WordPress REST, publication or actual theme rendering. Disabled fixture actions never pretend to save or publish. Verify full integration separately in WordPress Playground or wp-env.

For exploratory design work, create distinct stories under an Explorations title, register viewport dimensions if necessary, capture variations, and request review before changing shared components. Prefer the WordPress design system skill and native public APIs, then project design rules; use external design critique skills as optional aids.

The preview compiles all first-party JSX (including the Storybook decorator) with the automatic React runtime. Chromium and WebKit smoke tests cover every indexed story; a working gallery shell alone is not a passing preview. Shared frame headers and canvas toolbars are used in both production and review fixtures. Baselines are browser-specific under design/baselines/.

## Pigment iteration

Pigment is the approved modernist interface direction, building on the earlier Studio explorations. The standard stories import the same shared CSS and semantic foundations as WordPress; there is no separate experimental CSS. Desktop sidebar visibility controls live in the main header, and mobile navigation retains its existing tabs. The earlier comparison deployment is retained as historical evidence. Review the two full workspace stories, token inspector, native controls and feedback/overlay story. Browser tests verify computed design tokens, frame isolation, collapse behaviour, mobile touch targets, dialog focus and every story rendering. Screenshot approval is still manual.

Impeccable's upstream Operate, polish and craft-floor references informed this pass. The skill launcher and detector were not available in the remote editing environment, so this is a source-led refinement with Playwright evidence, not a completed Impeccable CLI audit. See PRODUCT.md and DESIGN.md for the committed visual direction.

The navigation and property refinement uses the same LayerRow, FrameSection, PropertyRow and Inspector in production and Storybook. The nested fixture tree uses synthetic block names; it is not a real WordPress data source. Browser checks cover disclosure versus selection and property override/reset. Continue to verify real site integration separately.

## Component catalogue

Storybook is organised into Foundations, Primitives, Property fields, Compositions and Workspace. Each field has independent interactive examples using production components; use the Controls panel to adjust fixture values, source and panel width. Reference suites keep their existing story IDs for links and regression tests. The gallery groups stories using the manifest and supports search. Every indexed story must have a manifest entry and Chromium/WebKit screenshot coverage. The frame dialog is shared with the application; its content records and apply callback are synthetic. No public story writes to a real WordPress site.
