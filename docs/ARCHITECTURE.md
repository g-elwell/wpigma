# WPigma architecture and delivery plan

## Product boundary

WPigma is a WordPress-native visual and programmatic design environment. It improves access to WordPress's existing styling system and fills genuine capability gaps. It is not a replacement Site Editor, CSS renderer, theme format or AI platform.

| Concern | Authority |
| --- | --- |
| Theme defaults and style variations | WordPress theme |
| Published user styles and revisions | WordPress Global Styles |
| Registered blocks, patterns, templates | WordPress |
| Draft snapshots and preview state | WPigma, until native equivalents exist |
| Canvas layout and private compositions | WPigma using native block markup |

## Design model

A draft is a complete snapshot of the active theme's editable user layer with a base published revision and its own revision identifier. A draft reset deletes a declaration, revealing inherited defaults. Reverting to the published value is a separate operation. Preserve unknown fields, and report any core normalisation at publication. Distinguish declared origin data, resolved theme JSON and actual computed CSS; they answer different questions.

Persistent operations belong to shared PHP services. REST controllers and core abilities consume those services; browser-only abilities interact with WordPress data stores. Keep the WPigma namespace stable, but prefer native equivalents as they appear.

## First ability slice

- wpigma/get-styles: read published or explicit draft user layer plus native resolved configuration; JSON strings preserve object/array shape.
- wpigma/list-style-drafts: discover drafts for the active theme.
- wpigma/create-style-draft: branch from the published user layer.
- wpigma/update-styles: revision-checked batch set/reset on a saved draft, never live. Paths address object keys beneath settings or styles. Replace arrays as a whole. For set, valueJson is a JSON-encoded value. This initially validates the document envelope, not every native style property.

The existing REST save operation uses the same draft persistence service. These abilities use the native registration lifecycle and edit_theme_options permission; they are exposed via the native abilities REST API. They do not create an AI assistant or automatically expose tools to every integration. Publication is intentionally not an AI ability yet.

Example input for update-styles:

```json
{
  "draftId": 42,
  "expectedRevision": "<revision returned by get-styles>",
  "changes": [
    {"operation":"set","path":["styles","typography","fontSize"],"valueJson":"\"18px\""},
    {"operation":"reset","path":["styles","blocks","core/button","color"]}
  ]
}
```

## Full-site preview (next vertical slice)

Keep existing short-lived iframe previews independent. Add a distinct, explicitly started browser-scoped draft preview session and a toolbar indicator, draft switcher and exit action. Use a nonce-protected start/stop flow; validate user, session, theme, draft and capability per request. Resolve a saved draft fresh on navigation. Substitute the user layer using wp_theme_json_data_user before style resolution. Do not mutate the live record, permit anonymous access, or apply the override to administrative/REST writes. Exclude shared page, CDN and object-cache data; configure cache bypass before PHP, test persistent object caching and logged-out requests. Prefer frontend only initially; editor canvas integration follows after safe read/write boundaries are demonstrated. Expired or deleted draft returns to published styles. No rollout until isolation is tested.

## Delivery sequence

1. Restore and validate existing source/build. Native style discovery, shared draft services and server abilities.
2. Complete schema-aware style reads, declared-layer provenance, token editing and draft lifecycle; explicit native publish with conflict checks and tests. Current hash checks are optimistic, not a database compare-and-swap.
3. Full-site preview isolation and toolbar, then client-side integration.
4. Reusable compositions and frames referencing explicit styles and native blocks; expose persistent canvas operations and contextual client actions.
5. Agent evaluation cases: primary colour, body typography, global button styles, reset, stale conflict, draft-only redesign, mobile/desktop frames, preview isolation. Add integration tests for permissions, schema validation, published parity and deactivation.
6. Native import/export, pattern promotion, browser-computed style inspection and visual feedback where justified.

Avoid direct theme-file editing, competing design tokens, custom rendering, proprietary AI chat and duplicate core capabilities. Full-site previews and later slices remain planned until implemented and validated.

## Implemented increment: discovery and frontend browsing preview

The bootstrap and theme-context ability share the native runtime context service. Path provenance reports declarations from core, block, theme and selected user layer independently, and a native resolved result. Published comparison is not part of draft inheritance. Preset origin arrays and CSS cascade are not flattened or inferred.

Saved drafts can start a separate frontend preview via a nonce-protected browser navigation; the cookie is host-only, HttpOnly, SameSite=Lax, signed and bound to the site, theme, user and WordPress login session. It expires after one hour. Each eligible GET/HEAD request reloads the draft, clears native theme JSON caches and substitutes the user layer. Admin, REST, feed, iframe and write requests are excluded. The toolbar switches saved drafts and exits. The preview is not an editing sandbox; normal frontend interactions can have side effects. External object caching is fail-closed by default; only opt in after verifying nonpersistent theme_json groups and page-cache bypass. No guarantee is made for arbitrary third-party caches or plugins. The get-preview-url ability returns a browser navigation link, not a preview mutation. Editor preview and full runtime validation remain outstanding.

## Persistent canvas abilities

`wpigma/get-canvas` reads the current authenticated user's canvas for an explicit saved draft. `wpigma/update-canvas` applies an ordered batch of add-frame, update-frame, remove-frame or set-view operations against that canvas revision. Composition frames use the existing native block markup field. No additional composition store, native post/pattern writes or publishing are introduced. Reusable cross-draft composition entities remain a separate design decision; existing compositions can be copied through markup or native pattern references.

Both UI and abilities use the shared user-meta persistence service. The browser requests `GET /wpigma/v1/canvas/{id}?snapshot=1` and sends `expectedRevision` on writes; old unversioned writes are rejected rather than overwriting changes made by an agent. The legacy GET shape is preserved. A conflict stops queued writes and uses the existing explicit reload/discard interaction. An open tab is not automatically refreshed by server-side changes. Existing user-meta writes use WordPress's previous-value condition; first creation is optimistic because user metadata has no unique database constraint. No database-wide atomicity is claimed. Composition markup from agents must pass native WordPress post sanitisation; the operation rejects unsafe content rather than silently rewriting it. URL frames require a public same-site URL and frontend renderer.

Example (after reading a canvas revision):

```json
{
  "draftId": 42,
  "expectedRevision": "<canvas revision>",
  "changes": [
    {"operation":"add-frame","frameId":"card-desktop","frame":{"source":"composition","name":"Card desktop","width":1200,"markup":"<!-- wp:paragraph --><p>Example</p><!-- /wp:paragraph -->"}},
    {"operation":"add-frame","frameId":"card-mobile","frame":{"source":"composition","name":"Card mobile","width":390,"x":1300,"markup":"<!-- wp:paragraph --><p>Example</p><!-- /wp:paragraph -->"}},
    {"operation":"set-view","view":{"mode":"canvas","active":"card-mobile"}}
  ]
}
```

Validation: deterministic frame operations, preservation, invalid frame rejection, missing-state reads and stale revision handling are smoke-tested. Live WordPress tests must cover permissions, native block rendering, current-user isolation, concurrent writes, queued browser saves, reload after conflict and ability schemas. The next client abilities should reuse wpigma/selection and wpigma/canvas stores, not introduce another selection model.

An initial canvas read is non-persistent. Draft canvas copying checks that the destination is still unsaved rather than replacing a concurrently created canvas. A stale read from before a copy cannot replace the copy's revision. Reload waits for queued writes to settle.

Browser persistence tests exercise the real save queue and reducer against a substituted REST transport: queued revision chaining, agent conflict blocking and explicit reload, and destination protection on copy. They do not replace live WordPress tests.

## Contextual browser abilities

The native WordPress 7.0+ JavaScript Abilities API is loaded as a core script module on the Pigment page. The existing WordPress Scripts bundle dynamically imports the registered module, without bundling a separate abilities registry or introducing a dependency lockfile change.

- `wpigma/get-editor-context`: current draft ID (zero for an unsaved draft), dirty state, explicit native document JSON, current selection, canvas status and frame summaries.
- `wpigma/select-editor-target`: select a loaded frame or design-system section through the existing selection store. Does not change active preview or pan the canvas.
- `wpigma/edit-local-styles`: apply an explicit set/reset batch to unsaved user-layer styles with the existing immutable editor operations; one undo entry, no save or publish.
- `wpigma/undo-editor-change`: use the editor's existing undo history.

Mutations require the draft ID and page-local `expectedContext` returned by the latest context read. They reject busy, changed or switched editor state. Tokens are not server revisions, authentication credentials or cross-page identifiers. Browser abilities do not directly invoke persistent server tools or synchronize externally modified drafts; server-side revision checks remain authoritative. Use the server abilities for saved canvas and composition operations. Current block selection is readable, but direct block-instance mutation, canvas scrolling and arbitrary block selection require a separate validated integration. No proprietary assistant or browser-to-server execution bridge is introduced.

Source: https://make.wordpress.org/core/2026/03/24/client-side-abilities-api-in-wordpress-7-0/


## Native design lifecycle (prototype; not approved for production)

The proposed user model is one live design per theme and any number of named drafts. Newly written drafts are native `wp_global_styles` posts scoped with the core `wp_theme` taxonomy. Legacy `wpigma_design` drafts remain readable and are converted in place on explicit save/publish to retain canvas IDs. Live saves require an explicit status and revision. Publication validates against the currently displayed live revision rather than an old creation baseline, validates through the native REST controller, promotes the chosen post and demotes other published records for this theme. It does not replace the previous document. A database-backed per-theme mutex serializes WPigma mutations; compensation attempts to restore statuses on failure. This is not a database transaction and does not serialize third-party/native editor writes. An abandoned lock fails closed and needs an administrator to remove the corresponding private option after checking for ongoing writes. Native resolver caches are cleared after transitions. Draft AI APIs continue to reject live targets; canvas access permits either target. Preview cookies remain browser-scoped, not tab-scoped.

Required validation before activation/merge: actual WordPress 7.1+ and Playground SQLite mutex compatibility; legacy conversion including revision restore and unknown property preservation; permission and taxonomy scoping; native Site Editor and stale open editor IDs; duplicate published records and injected partial failures; cache invalidation and deactivation; two concurrent publications/saves; user canvas and preview identity; draft-only abilities; native REST validation/sanitisation feedback. The existing design review must pass in Chromium and WebKit. No visual baseline approval or runtime parity is claimed.

The draft REST guard rejects normal native REST writes to draft Global Styles IDs (including stale Site Editor IDs), permits draft reads only with edit_theme_options, and exempts only the exact in-process request used by the domain service. It does not serialize external writes to the live record or guarantee protection while the plugin is deactivated. The candidate Playground test now exercises real draft creation, draft/live targeting, stale publication, promotion, live save, rollback by repromotion and confirmation cancellation.
