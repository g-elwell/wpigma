# WPigma engineering instructions

- Prefer WordPress public APIs, packages and standards. Use @wordpress/scripts with default dependency extraction. Do not introduce a second production build pipeline.
- Use @wordpress/data descriptors, selectors, resolvers and thunks. Use core-data for native entities. Components must not perform direct REST calls.
- Keep the editable user layer independent of resolved styles. Never copy inherited values into overrides unless explicitly requested. Preserve unknown fields in workspace documents.
- Use native PHP resolution as the authoritative renderer. Do not implement a second theme.json interpreter. Isolate optional/private WordPress API access behind adapters.
- Saving drafts must never mutate live Global Styles. Publishing is an explicit, privileged action and must reject stale base revisions. Acknowledge conflicts deliberately, not silently.
- Use WordPress coding standards, native components, i18n and accessibility conventions. Keep custom UI CSS scoped to WPigma.
- Add tests for changes, especially document preservation, render parity, preview isolation and publication. Treat network/build/runtime restrictions as blockers, not successful validation.

- Keep preview frames and personal canvas preferences independent from the design document. Only the native user layer is published. Use native read-only BlockPreview where possible, share resolved styles, mount visible previews only and allow a single interactive composition editor. Do not introduce a drawing library.
