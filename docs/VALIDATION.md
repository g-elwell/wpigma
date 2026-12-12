# Release validation gate

## Completed offline

- Twelve Node tests: five frame tests (source/renderer independence, dimensions, duplication, reset/deletion, bounds, frame cap) and seven document tests: leaf updates, reset, arrays, stable preset identity, JSON shape, path safety and draft initialization.
- Nineteen PHP smoke assertions: five canvas validation checks plus shape and size validation, style-tag escape rejection and preview URL restrictions. Uses minimal stubs, not WordPress.
- PHP syntax checks on all PHP source and generated asset manifest.
- JavaScript syntax/JSX transpilation and bundle syntax check using locally available TypeScript; module syntax checked for all eight modules.
- Chromium exercised the compiled application with substituted WordPress components, a mocked REST adapter and sample content: add, duplicate, drag, resize via settings, switch source, front-end iframe displaying fixture HTML, fit, restore persisted configuration into a fresh app instance, edit a private composition, palette and search navigation. No uncaught browser errors in the completed scenario. Screenshots are browser captures of this harness, not native WordPress screenshots.
- Rebranding scan of current source; original licence retained.

## Required before a release

1. Install dependencies over the network, generate and commit the npm lockfile, run the canonical `wp-scripts build`, JS/CSS lint and WPCS; resolve all failures. Validate dependency tags and WordPress 7.1/7.2 compatibility.
2. Run on a clean WordPress block theme. Open Appearance → Pigment; verify no PHP/JS errors, native block registration and canvas rendering.
3. Change colour, typography, spacing, tokens, global element, block, responsive state and interaction state. Compare native editor and actual front-end screenshots with the same published styles. Check reset removes the override, not just reassigns the default. Verify font assets, custom blocks, block variations and dynamic blocks.
4. Create two drafts, reload the admin page, switch and duplicate. Confirm the native Global Styles record is unchanged after save/delete/preview. Publish one and verify changes survive plugin deactivation. Check native revisions. Test stale draft and live revision conflicts; verify explicit baseline acknowledgement enables intentional replacement. Conflict checks are optimistic, not atomic against every concurrent external writer.
5. Open actual front-end previews of homepage and posts with desktop and mobile widths. Test token expiry, anonymous requests, a different user, a changed theme, malicious paths, CDN/page-cache bypass, persistent object caches, and simultaneous preview sessions. Ensure unauthorised responses and published pages never disclose draft styles. Test custom CSS sanitisation under restricted roles.
6. Run browser tests and inspect accessibility. Check cross-origin/multisite behaviour. Create and arrange multiple frames with each source type; switch focus/canvas, toggle renderer, duplicate, resize, pan and zoom. Verify the iframe viewport remains constant through zoom; check frame selection and native BlockPreview settings updates. Reload, switch users/themes/workspaces and verify preferences remain scoped. Test save errors, pending-write warnings, empty frames, off-screen suspension and composition editing with custom/dynamic blocks. Check that publication excludes frame data and original posts/templates are unchanged. Profile 1, 4, 8 and 16 frames with realistic templates and plugins. Validate front-end fragment/template rendering and post context. If later introducing CSS-only front-end updates, measure parity against a complete native render.
7. Test WordPress Playground on the intended WP/PHP versions with the canonical build ZIP; the supplied blueprint expects the plugin ZIP to be available at an accessible URL.

## Known gaps

No WordPress runtime, npm registry access, Composer binary or Docker was available here. The archive's development-preview assets were produced once using offline TypeScript transpilation and a minimal module wrapper, not wp-scripts. No successful real WordPress installation, native WordPress browser test, standard lint run, or production release is claimed. The Chromium harness is not a substitute for WordPress integration testing. Template post context and native engine compatibility are particularly important runtime checks. The source is the canonical deliverable; regenerate the bundle with wp-scripts for release.

## Restored source and first ability slice

The restored baseline CI reported ETARGET for @wordpress/api-fetch@wp-7.1. Build-time WordPress packages now use the published wp-6.9 distribution line as a compatibility fallback; the supported runtime and Playground blueprint remain unchanged. WordPress Scripts externalises WordPress dependencies, but build success is not runtime compatibility. Confirm all tags, commit a lockfile from a successful install and validate the actual 7.1+ runtime before changing the release gate.

PHP smoke and Node unit tests run before dependency installation. The ability patch tests check set/reset, untouched data, input preservation and malformed changes. Add live WordPress tests for discovery, permission denial, schema rejection, stale revisions, native resolution, and unchanged published styles. Full-site previews require separate cache-isolation and browser tests.

## Frontend preview increment

Smoke tests cover signing, expiry, session isolation, tampering and provenance presence semantics. Live tests must verify start/stop/switch, navigation, two separate sessions, anonymous access, logout, theme switching, deleted drafts, saved changes, REST/admin requests, no published write, caching with warm and cold caches, and no preview leakage. Configure page-cache bypass for authenticated users and preview cookies before using this feature. Persistent object caching remains disabled for full-site preview by default. Test native theme JSON resolver behaviour and ability registration on the supported runtime; standalone smoke success is not a release gate pass.

## Browser abilities

Node tests exercise the local controller using injected store readers and writers, including selection, stale context, explicit draft identity, undo grouping, preservation of saved styles, rejection of invalid paths and unsafe document input. These do not exercise the native registry. Verify on real WordPress 7.1+ that the module resolves using the core import map, the four abilities appear in the native registry, schemas validate, and invoking the tools changes the actual editor state without saving or publishing. Test a saved and unsaved draft, switching drafts, an open editor with queued canvas writes, and a failed or unavailable script module. Test with an actual AI integration separately.
