# Pigment

A WordPress-native visual design environment for block themes. Pigment edits the active theme's Global Styles **user layer**, not theme files. Independent drafts are stored as private WordPress posts; publication uses the native Global Styles REST controller.

## Architecture and AI readiness

Pigment exposes and extends native WordPress design capabilities without replacing them. See [engineering instructions](AGENTS.md) and the [architecture and delivery plan](docs/ARCHITECTURE.md). The first server-side abilities read native styles, list/create drafts and apply revision-checked changes to drafts. Theme-context and path-level provenance abilities expose native declarations and resolved values. Save a draft and use **Preview site** to browse the frontend with that draft applied for up to an hour. The admin toolbar switches drafts and exits preview. The preview is bound to the current browser login session; cached sites require the configuration described below. Client abilities and AI integration are planned separately.

## Development-preview upgrade note

The technical naming change introduces new plugin, REST, ability, browser-storage and canvas metadata identifiers. Existing installations must deactivate the previous plugin before installing Pigment. Published Global Styles and native style draft posts are unaffected; existing personal canvases and sidebar preferences are not automatically migrated. Update external integrations and cache bypass rules to use the new identifiers.

## Try Pigment in WordPress Playground

[Launch Pigment in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https%3A%2F%2Fraw.githubusercontent.com%2Fg-elwell%2Fpigment%2Fplayground-build%2Fplayground.zip)

The demo installs Pigment on WordPress 7.1 with PHP 8.3 and Twenty Twenty-Five, creates sample pages and posts, signs you in and opens Appearance → Pigment. Changes are made to a disposable site, not your live WordPress installation.

The `playground-build` branch initially contains the offline v0.2 development preview. The `Validate and build` workflow builds the plugin once after successful smoke tests on pushes to `main`, then publishes the Playground bundle from the same ZIP artifact. A failed build leaves the last available preview intact. Check `BUILD.txt` in that branch for its provenance. The source repository must be public for this unauthenticated launch link; private repositories can use the local Playground CLI instead. The workflow also performs additional standards checks; those checks do not block the existing preview publication gate.

To run the same bundle locally (including for private development):

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run plugin-zip
python3 playground/build-bundle.py pigment.zip /tmp/pigment-playground.zip
pnpm dlx @wp-playground/cli --blueprint=/tmp/pigment-playground.zip server
```

The Playground setup has not yet been run against WordPress; see `docs/VALIDATION.md` for the release gate.

## Install the development preview

On a disposable WordPress 7.1+ installation with PHP 8.0+ and an active block theme, upload the supplied preview ZIP via Plugins → Add New → Upload Plugin. Activate it and open Appearance → Pigment. The preview distribution was assembled offline and has not been exercised against a running WordPress installation. Do not use it on a production site until the integration checks pass.

## Development

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run env:start
```

WordPress Scripts is the canonical JavaScript build system; its default dependency extraction and generated asset manifest are used. Node 22+ is required. No Composer runtime autoloader is needed. `composer install` installs PHP coding-standard tooling. Use the pinned pnpm version declared in package.json (enable Corepack with `corepack enable` or install that version of pnpm). Commit lockfile changes whenever dependencies change.

```sh
pnpm run test:unit
php tests/php-smoke.php
pnpm run lint:js
pnpm run lint:css
composer lint
pnpm run plugin-zip
```

For a clean local installation, `wp-env` provides the WordPress runtime. Use an active block theme; the plugin does not manage classic themes. See `docs/VALIDATION.md` for the integration gate.

## v0.2 — canvas and inspector

- Independent named design workspaces; save, duplicate, delete, explicit publication and baseline acknowledgement.
- Immutable user-layer edits with per-property reset, undo and redo, JSON import/edit and override export.
- Installed-runtime style/settings definitions, registered blocks, elements, supported interaction states and responsive selectors.
- Colour, gradient, typography, spacing and shadow preset editing, with stable slugs and native origin handling.
- Persistent preview frames for a style book, individual blocks, custom compositions, registered and saved patterns, posts/pages, templates, template parts and public same-site URLs.
- New canvases open in board mode with three native homepage viewports (desktop 1280 × 900, tablet 768 × 1024, mobile 390 × 844) and paired 960 × 1500 editor/front-end style-guide frames using the same sample blocks. Homepage frames use WordPress's actual front-page template. Existing saved canvases are preserved. Scroll within a frame to view content beyond its viewport.
- Focus and free-position canvas modes; independent frame dimensions, duplicate/remove, drag, pan, zoom and fit. Canvas zoom scales the display without changing the preview viewport.
- Editor and front-end modes per frame (URL-only sources have no editor representation). Post/page editor mode shows content; front-end mode shows the complete site page. Templates may use a selected post/page context.
- One shared read-only editor settings provider with native `BlockPreview` instances for visible frames. Off-screen frames are unmounted. A separate `BlockEditorProvider`/`BlockCanvas` edits a private composition, never the source post or template.
- Authenticated front-end preview using request-scoped user-layer substitution, native template canvas rendering for block fragments, and short-lived tokens. Selection uses native block markers and best-effort iframe hit testing.
- Centralised server-authoritative style resolution, debounced by 180 ms for editor previews; visible front-end frames reload after a 550 ms debounce. This version deliberately does not depend on an unverified client-side Global Styles engine.
- Full-screen application shell, searchable block/category and element navigation, compact inspector and visual colour palette.
- `pigment/canvas` WordPress data store with REST resolvers and serialised writes. Frame content, position, renderer, active frame, focus/canvas mode and zoom are saved automatically in private WordPress user metadata, scoped to the active theme and workspace. A newly saved design inherits the unsaved workspace canvas. Canvas data is never written to Global Styles.

## Scope and limits

The initial implementation intentionally replaces most of the older editing infrastructure rather than preserving incompatible controls. The original block example helpers and native block canvas approach are retained. This is an early functional implementation, not a tested production release. It does not yet guarantee full theme.json schema coverage, computed CSS inheritance, native rendering parity, instant front-end updates, native multi-frame rendering parity, full theme-file export, template editing, or comprehensive browser compatibility. Canvas is initially limited to 16 frames and 1 MB of persisted configuration, with 256 KB per front-end block fragment; dimensions can be changed in the frame settings dialog (not by dragging resize handles). The entity selector initially loads up to 100 published records per content type. The layout is personal, not shared or collaborative; concurrent edits in different browser tabs are last-write-wins. Canvas scroll offset is not persisted. Real multi-frame performance has not been profiled. Unsupported properties are preserved in draft JSON; native WordPress may normalise or discard them during publication. The raw JSON editor is a fallback, not full visual coverage.

The front-end preview is a privileged view of the real site. Configure any CDN, reverse proxy or advanced page cache to bypass logged-in requests, `pigment_preview` query requests and the `pigment_site_preview_*` cookie before PHP executes. Persistent full-site preview is disabled when an external object cache is active unless the operator explicitly defines `PIGMENT_ALLOW_PERSISTENT_PREVIEW_CACHE` as true after validating cache isolation. Full-site preview is frontend-only and does not change the native editor's published style state. WordPress cannot override a cache hit before PHP executes. A site's own JavaScript may still have side effects. Never treat the iframe as a security sandbox for untrusted themes or plugins. Same-origin admin and site cookies are required for front-end preview.

## Licence

GPL v2 or later; see LICENSE.txt. Derived from the source snapshot supplied by its original contributor. Original upstream commit: `23807fd51cc1e49644ff1a0ab0d79f85a4e7dc9d`. The supplied archive has no upstream Git history.

## Interface design system

See [DESIGN.md](DESIGN.md) and [design review tooling](docs/design/README.md). Run `pnpm run design:dev` to inspect production components, theme-token inspector fixtures and representative layouts. The mobile review gallery is at /review/. CI builds the static Storybook, captures browser screenshots, and publishes the validated main-branch build to GitHub Pages. [Open Storybook](https://g-elwell.github.io/pigment/) or the [mobile review gallery](https://g-elwell.github.io/pigment/review/) once Pages is enabled. Vercel remains optional for branch previews. Storybook is development-only and is not part of the WordPress plugin ZIP.
