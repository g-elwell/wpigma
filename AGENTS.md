# Pigment engineering instructions

- Prefer WordPress public APIs, packages and standards. Use @wordpress/scripts with default dependency extraction. Do not introduce a second production build pipeline.
- Use @wordpress/data descriptors, selectors, resolvers and thunks. Use core-data for native entities. Components must not perform direct REST calls.
- Keep the editable user layer independent of resolved styles. Never copy inherited values into overrides unless explicitly requested. Preserve unknown fields in workspace documents.
- Use native PHP resolution as the authoritative renderer. Do not implement a second theme.json interpreter. Isolate optional/private WordPress API access behind adapters.
- A design is a native wp_global_styles post scoped by wp_theme. Save edits the explicitly selected design in its existing status. Draft saves must never mutate live styles. Publication changes post statuses, not document contents, and checks both the selected and current live revisions.
- Use WordPress coding standards, native components, i18n and accessibility conventions. Keep custom UI CSS scoped to Pigment.
- Add tests for changes, especially document preservation, render parity, preview isolation and publication. Treat network/build/runtime restrictions as blockers, not successful validation.

- Keep preview frames and personal canvas preferences independent from the design document. Only the native user layer is published. Use native read-only BlockPreview where possible, share resolved styles, mount visible previews only and allow a single interactive composition editor. Do not introduce a drawing library.

## Architectural contract

- Pigment exposes and extends WordPress design capabilities; it must not compete with WordPress as a rendering engine, editor, theme format or published source of truth.
- Before adding a capability, inspect installed public WordPress APIs and the core roadmap. Reuse first, extend second, introduce replaceable adapters only for real gaps. Retire redundant implementations as core evolves while protecting existing public contracts.
- Use **design**, **draft**, **live**, **revisions**, **preview**, and native **style variations** in user-facing language. Pre-release storage does not require migration or compatibility adapters.
- Published output must survive plugin deactivation. Keep native Global Styles, presets, patterns and templates native. Never write theme files as a side effect of publishing styles.
- Abilities are first-class consumers of shared domain services, not alternative implementations. Prefer server-side abilities; reserve client abilities for current selection, unsaved state and UI navigation. Register through core with clear schemas, permission callbacks, explicit targets and error contracts. Do not build a proprietary AI provider or chat system as a prerequisite.
- Default AI mutations to drafts. Never infer write targets from preview state. Require an expected revision for edits, and block stale publication; publish only through a separate privileged, explicit action. Interactive AI publishing requires user approval.
- Distinguish declared layers, native resolved configuration and browser-computed CSS. Do not claim complete cascade provenance from theme.json.
- Drafts replace the published user layer during previews, not merge on top of it. Keep full-site preview separate from iframe previews. Authenticate each request and isolate caches; fail closed for invalid sessions. Do not override native editor writes.
- Compositions should use native block markup and be independently reusable across style targets; canvas state is not published.
- Maintain deterministic tests for intent, untouched-value preservation, reset, conflicts, native publish, permissions and preview isolation. Do not claim production readiness without runtime validation.

See [architecture and delivery plan](docs/ARCHITECTURE.md).

- Maintain a single transient `pigment/selection` store for canvas, frame, block and design-system selection. The inspector is derived from selection; Global and block selections expose Styles/Settings tabs; the global selection identifiers remain distinct ability navigation targets behind a single Global row. Tokens remain a separate design-system entry. Keep Tokens and Global under an accessible but visually unheaded navigation group, with the same neutral selected treatment as frame rows. The Frames heading has only an accessible icon-only add action and no count. Frame trees and inspector sections start collapsed and retain disclosure state in memory. Frame and block disclosure is exclusively manual; use nested lists with named native disclosure buttons and aria-controls, and no expansion controls for leaves. Use one subtle selection highlight, never a separate active-preview marker. Do not reintroduce a second navigation hierarchy or a separate Assets panel. Frame creation uses the shared frame dialog; draft management belongs in the header. Distinguish an active preview from a selected object.

## Interface design and review

- Read [DESIGN.md](DESIGN.md) and [design review tooling](docs/design/README.md) before interface work. Reuse production components in src/ui and native WordPress primitives before adding new ones. Extend the library only for real application patterns. Application tokens must never depend on the edited theme.
- Significant UI changes require a real component story or updated composition, Playwright interaction and deliberate screenshot review at relevant viewports (run the full design workflow manually when needed before merge). Routine PRs do not require a full screenshot catalogue. Use synthetic data in public stories. Do not treat fixture screenshots as live WordPress validation. Only update approved visual baselines deliberately after review.
- Keep WordPress Scripts as the sole production bundler. Storybook is development-only and deploys as a static review site. No parallel production component implementation or design-system package release.

- The approved UI direction is Pigment (see PRODUCT.md and DESIGN.md). Use Impeccable's Operate/polish guidance when refining interface work; keep preview and production styling shared. Do not introduce a new style direction or approve new screenshot baselines without explicit review. Keep desktop sidebar visibility controls in the header overflow View group; never add permanent panel-toggle buttons beside the logo or a second bar. Keep the theme and status outside the design-name dropdown trigger. Preserve the approved fluid-P mark and native technical identifiers.

- Use the shared `ColourField` for all Pigment solid-colour editing. Preserve preset references by slug and never collapse them into literal hex values. Use literal-only mode when defining palette or duotone entries. Keep reset and inheritance with the parent field.

- Consult docs/design/field-audit.md and reuse the shared property field registry (`fieldDefinition`, `ValueField`, `BoxField`, `ColourField`, `UnitsField`) for settable values. Prefer native preset references and constrained choices; preserve unsupported values with advanced editing rather than coercing them.

- Only show preset selectors for existing applicable theme tokens; never invent convenience presets. If none exist, show the custom editor directly. Keep intrinsic enum choices separate from design tokens.

## Build and dependency management

- Use the pinned pnpm version from package.json; commit pnpm-lock.yaml with dependency changes. CI and deployments must use frozen installs. Do not add a second package-manager lockfile.
- Retain WordPress Scripts and native dependency extraction. CI builds and packages once per commit and uses the same artifact for Playground publishing. Keep Storybook separate as a development-only review build.
- Do not bypass pnpm's dependency isolation or approve arbitrary dependency build scripts; explicitly declare missing dependencies or allow only reviewed lifecycle scripts when needed.

- Do not invent preset options: actual theme tokens only. Use constrained numeric, visual keyword and native media controls where possible, with explicit advanced CSS entry for values not representable by the simple editor.

- Review [the component-suite audit](docs/design/component-suite-audit.md) before adding or replacing controls. Prefer public WordPress exports at the pinned package version; isolate experimental APIs in `src/ui/native.jsx`, never unlock private APIs. Native UI must preserve the draft Apply boundary, preset identity and partial overrides; fall back for unsupported values.


- Persistent canvas abilities and REST writes must share the same revision-checked service. Use explicit saved draft IDs and stable frame IDs, preserve unrelated frame properties, and never let a stale browser overwrite a newer agent change. Compositions currently use native serialized markup within frames; do not introduce a second format or prematurely duplicate the native pattern system. Browser-only selection belongs in the existing selection store.

- Client abilities must use the native WordPress script-module registry and existing pigment/design, pigment/canvas and pigment/selection stores. Contextual writes must be explicit, reject stale or busy editor context, and reuse existing undo; never implicitly save or publish. Keep persisted server operations separate.

- Every shared UI component and meaningful supported variant must be independently inspectable in Storybook, under Foundations, Primitives, Property fields, Compositions or Workspace. Provide controlled args where meaningful, representative narrow inspector widths, native and fallback cases, preset and custom values, and source/reset states. Keep production components shared; register every story in the review manifest and maintain interaction coverage. Do not mark new shared UI complete without catalogue coverage.

- Publish Storybook from the existing successful main-branch design review build using GitHub Pages. Do not introduce duplicate build/install jobs, external deployment credentials or publishing permissions on pull requests. Keep static assets and review links relative for the repository subpath.

## CI and merge discipline

### Agent delivery loop

- Treat a development task as complete only when its requested changes are validated and, where merge is authorised, merged. A PR URL is an intermediate result, not proof of completion.
- Before beginning another task, inspect any open PR for the same work; reuse its branch when appropriate. Do not duplicate concurrent work. Check the current head SHA before every repair and avoid overwriting another actor's changes.
- Run the documented checks in the available execution environment. If dependencies or a terminal are unavailable, use GitHub Actions as the validation runner rather than asking the user to relay CI errors.
- After pushing, read the PR metadata and inspect Actions runs for the exact head SHA (pull_request event), then their jobs and failed job logs. Inspect both required checks, `build` and `review`, and diagnose independent failures together. Check for newer commits before making a repair. Apply scoped fixes on the same branch, push, and inspect the new head's runs. Reuse generated lint repair patches where available; review the diff and ensure it applies to the current head. Never treat a patch artifact as passing CI.
- Perform up to three evidence-led repair cycles per active task; retry transient infrastructure failures once when justified, but do not rerun deterministic failures without a fix. Escalate ambiguous requirements, repeated failures, access restrictions and decisions outside the task scope. Do not weaken checks, change baselines without approval or bypass branch protection.
- Enable squash auto-merge on the individual PR when the user has authorised merging, while required checks are pending. If GitHub reports auto-merge is unnecessary because the PR is already eligible, verify current-head checks and merge normally. Re-read PR state after validation or merge; report merged only when GitHub confirms it. Recheck auto-merge after repairs.
- If a check is still pending when the active execution budget ends, report the exact PR, head/check state and whether auto-merge is enabled. Do not promise background polling or repair unless a real execution mechanism is configured. On the next development request, inspect any outstanding task PRs before starting unrelated changes. The user should not need to supply logs, ask whether a PR merged, or explicitly request routine CI repairs.
- Prefer the existing GitHub integration and standard deterministic tooling; no paid AI API, external runner or new credentials are required for this delivery loop. Keep CI read-only for untrusted PR code.

- Never merge a pull request while required checks are pending, failed or cancelled, including when the user requests a merge. Validate the current PR head and check for changes since validation; do not bypass failures by publishing a preview or rerunning unrelated jobs.
- Run `pnpm run lint:js`, `pnpm run lint:css`, `pnpm run test:unit`, `pnpm run build`, `php tests/php-smoke.php` and `composer lint` before requesting review where the environment supports them. Apply mechanical fixes with `pnpm run lint:js --fix`, `pnpm run lint:css --fix`, and `composer format`; review the diff and rerun checks. Do not add blanket lint suppressions or weaken tests to achieve a green run.
- UI pull requests must pass the critical Chromium interaction checks (`@merge`) in the required `review` job; non-UI changes report a successful no-op. Do not generate the complete catalogue or run WebKit on routine PRs. Full Chromium/WebKit review, screenshots and Storybook publication run after design changes merge to main and on demand. Inspect failures and fix regressions; never remove or weaken a failing behavioural check to get a PR merged. Significant visual changes still require deliberate visual review. Do not approve visual baselines implicitly.
- Playground publishing requires successful validation and packaging. If local validation is blocked, use the PR checks and disclose the blocker; do not merge unverified changes.

- Pigment refinement: use locally built Inter Variable for application chrome, shared Lucide-backed ChromeIcon for general-purpose icons, and registered WordPress block icons for native blocks. Consume semantic foundation tokens for typography and repetitive spacing/sizing; do not invent local visual conventions. Keep the existing branded canvas wallpaper unchanged. Keep new font and icon dependencies pinned with their licence notices included in the plugin package. Do not migrate the native component suite for cosmetic changes.

- Style targets are independent of frame instances and belong in the existing transient selection store. Isolate is a third, transient display mode; it must not persist synthetic previews or alter frame arrangement. Reuse the native resolved CSS and BlockPreview; any synthetic state rendering is preview-only, not a second theme.json interpreter. Keep supported but unrenderable targets editable. Never publish specimen data.
