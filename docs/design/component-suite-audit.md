# WordPress component-suite audit

Reviewed the full public export list of @wordpress/components on Gutenberg wp/6.9 (the installed package tag), relevant block-editor controls and the current Handbook. Production requires WP 7.1, so build-time and runtime exports must both be checked; do not import private APIs or add an independent editor runtime.

| Family | Components reviewed | Decision |
|---|---|---|
| Buttons, typography, icons | Button, ButtonGroup, Icon, Dashicon, BaseControl, VisuallyHidden, Text, Heading | Retain native Button; keep Pigment identity; the later approved visual refinement replaces handwritten general-purpose chrome glyphs with a pinned Lucide library via ChromeIcon. Preserve native registered block icons. |
| Basic forms | TextControl, TextareaControl, CheckboxControl, ToggleControl, FormToggle, RadioControl, SelectControl | Already native. Use native controls directly, not redundant wrappers. |
| Numerical input | UnitControl, NumberControl, RangeControl, DimensionControl, InputControl, AnglePickerControl | Adopt UnitControl and NumberControl behind adapter. Keep RangeControl for radius/shadow; AnglePicker is relevant only for actual angle properties, gradient picker already handles angles. |
| Side/corner editing | BoxControl, BorderBoxControl, BorderControl, experimental block-editor BorderRadiusControl | Adopt BoxControl for compatible spacing; radius control for compatible literal-only values. Keep advanced fields for arbitrary CSS and radius preset identity (6.9 infers presets by literal equality). BorderBoxControl emits flattened or per-side shapes; do not replace whole border group or resolve tokens to literal colors. Adopt BorderControl for compatible literal side borders where no palette exists. Retain token-aware per-property editing otherwise; defer BorderBoxControl pending an atomic group diff adapter. |
| Presets | FontSizePicker, CustomSelectControl, ComboboxControl, ColorPalette, ColorIndicator, ColorPicker, PaletteEdit, GradientPicker, CustomGradientPicker, DuotonePicker, DuotoneSwatch | Adopt slug-aware FontSizePicker, font-family CustomSelectControl, native swatch and DuotonePicker; retain token search by slug because ColorPalette callbacks are literal values; existing ColorPicker/GradientPicker remain. PaletteEdit cannot replace origin-aware token definitions. |
| Image | FocalPointPicker, ResponsiveWrapper, FormFileUpload, DropZone, DropZoneProvider | Native media frame already integrated. FocalPointPicker edits image-relative fractions, not equivalent to arbitrary CSS background-position; no new per-block image metadata in theme.json. Defer until a supported image-position/preview use case. |
| Alignment and choices | AlignmentMatrixControl, ToggleGroupControl, ToggleGroupControlOption, RadioControl | Adopt AlignmentMatrixControl for CSS background position (word-order adapter); retain text alignment with native Button because start/end/justify and existing values matter. Renderer switch already meets approved sliding behaviour; do not replace without equivalent narrow-frame and disabled behavior. |
| Search and selection | SearchControl, ComboboxControl, Autocomplete, FormTokenField, TreeSelect, CustomSelectControl | Adopt property and colour search, searchable frame content/block/post context. Keep small fixed selects. Do not introduce arbitrary tags or tree selectors for flat IDs. |
| Menus, panels, dialogs | Dropdown, DropdownMenu, MenuGroup, MenuItem, MenuItemsChoice, Popover, Modal, PanelBody, ToolsPanel, Navigator, TabPanel | Existing Dropdown hosts text inputs and commands (not a menu role); retain native Dropdown/Modal/Popover/PanelBody. ToolsPanel's hide/reset behavior conflicts with current explicit source rows; Navigator introduces new navigation model. Keep selected-object sidebar tabs and shared frame tree until keyboard/selection model can be preserved. |
| Feedback | Notice, NoticeList, Snackbar, SnackbarList, Spinner, ProgressBar, Placeholder, Tip, Guide | Keep persistent notices for draft/publish outcomes and Spinner for loads; no new fabricated progress or tours. Snackbar useful for ephemeral copy confirmations, not publication errors. |
| Layout, motion and editor | Flex, Grid, HStack, VStack, Spacer, View, Surface, Card, Elevation, Animate, ResizableBox, Draggable, Composite, TreeGrid, KeyboardShortcuts, FocusableIframe, SandBox, SlotFill | Existing canvas geometry, splitter semantics, preview isolation and drag handling are domain-specific; don't replace by a resizable box or generic draggable. Use native SlotFill and block-editor providers already present. Preserve flat Pigment layout, not cards. |
| Other primitives | DateTimePicker, DatePicker, TimePicker, QueryControls, ClipboardButton, ExternalLink, Disabled, TabbableContainer, NavigableMenu, Tooltip, TextHighlight, Truncate | No date/query inputs in supported theme schema; use where needed, not just for coverage. Native tooltip labels already used. ClipboardButton could support explicit copy actions later. |

## Implemented in this change

Native adapters for box, literal radius and side borders, numeric/unit, font presets, alignment matrix, duotone and searchable options. Add property search to the inspector, replace separate frame search + select, adopt SearchControl for palette filtering and ColorIndicator for swatches. Font family options display their font sample through CustomSelectControl. Keep the existing explicit Apply boundary for native compound/custom fields, and diff the native full-side object against the effective display before writing to the draft. Preserve references, unknown shapes and advanced CSS, and avoid native radius auto-matching a token by value. Experimental imports live in src/ui/native.jsx; no private API unlocks.

## Validation

Storybook native-suite story, existing field stories, browser tests for the adapters and search, unit tests for box patches. Confirm production runtime inside WordPress (especially experimental radius and the native media frame); Storybook alone is insufficient.

Sources:
- https://github.com/WordPress/gutenberg/blob/wp/6.9/packages/components/src/index.ts
- https://github.com/WordPress/gutenberg/blob/wp/6.9/packages/block-editor/src/components/border-radius-control/single-input-control.js
- https://developer.wordpress.org/block-editor/reference-guides/components/
- https://developer.wordpress.org/block-editor/contributors/design/design-system-packages/

Follow the WordPress design-system package migration component by component; do not add @wordpress/ui solely to recreate existing supported controls or bypass the pinned runtime.
