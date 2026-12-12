# Native property field audit

Basis: Pigment's bootstrap exposes WP_Theme_JSON::VALID_STYLES / VALID_SETTINGS (inc/designs.php). Reviewed the WordPress trunk constants and PRESETS_METADATA and the theme.json v3 living reference. These are allowlists, not typed JSON schema; a null marker is not a boolean. The runtime server schema remains authoritative.

| Property family | Shared editor | Native values |
|---|---|---|
| Text/background/border/outline colour | ColourField | preset reference or CSS colour |
| Font family, size | ValueField | font-family / font-size preset reference or CSS value |
| Weight/style/alignment/decoration/transform/writing mode | ValueField choice | known keywords, existing uncommon values retained |
| Line height/letter spacing/indent/columns | ValueField custom | validated CSS, unit selection when relevant |
| Margin/padding/gap | BoxField + ValueField | spacing references, scalar or native sides/axes |
| Radius | BoxField + ValueField | border-radius reference, live radius sample and px slider, native corners |
| Border/outline width and offset | ValueField | CSS length/keywords |
| Border/outline style | ValueField choice | CSS keywords |
| Dimensions / aspect ratio | ValueField | dimension/aspect-ratio references or CSS value |
| Gradients | ValueField + native GradientPicker | gradient reference, visual stops/angle or validated CSS expression |
| Box/text shadow | ValueField + ShadowBuilder | native reference, sample, single-shadow controls or validated CSS expression |
| Duotone | DuotoneField | native colour array, preset colour pair or custom pair |
| Background position/size/repeat/attachment/clip | ValueField choice | CSS keywords; compound size/position custom |
| Background image | ImageValueField | URL object, existing ref objects stay JSON |
| Settings capability flags | ToggleControl | explicit boolean, not guessed from null schema markers |
| Allowed spacing units | UnitsField | native array |
| Layout widths / breakpoints | ValueField | CSS length |
| Preset definitions | Tokens + literal-only ValueField / ColourField | native list entries |
| CSS, custom variables, font faces, arbitrary refs and unknown objects | existing advanced JSON/text fallback | preserve native structure |

Do not invent preset categories or force arbitrary CSS into numeric fields. Duotone does not have a native CSS preset reference in PRESETS_METADATA; selecting a pair copies its colours. Gradient custom editing uses native GradientPicker for stops and angle; shadow custom editing provides an optional single-shadow builder with offsets, blur, spread and colour, plus explicit CSS for multilayer shadows. Image selection uses the native media library with a URL fallback. Fluid and spacingScale have structured controls; per-side borders use shared colour, width and style controls. Native ref objects remain advanced editors. No new theme.json interpreter. Known property fields are shared; unknown schema values stay editable. Preserve existing references and do not commit on mode switch.

Sources:
- https://developer.wordpress.org/block-editor/reference-guides/theme-json-reference/theme-json-living/
- https://github.com/WordPress/wordpress-develop/blob/trunk/src/wp-includes/class-wp-theme-json.php

Preset availability: show only actual applicable theme tokens (including inherited and draft-defined tokens). Do not generate arbitrary radius, spacing or other preset values. With no applicable tokens, expose the custom editor directly. CSS keyword enums remain constrained choices, not presets. Existing unlinked values and missing references remain intact until explicitly changed.

Refinement: ordinary numeric values use a number input and unit selector; CSS expressions are an explicit alternative. Alignment and background positioning offer visual choices plus native selection for uncommon values. Shadow layers are split only at top-level commas and support add, remove, reorder and an explicit simple visual editor per layer; the entire CSS value is applied together. Background images use the native WordPress media frame where available; URL entry remains a fallback. The isolated story uses a synthetic media-selection adapter, not a real attachment library.

Structured field display combines resolved sibling values with the current partial override without writing inherited values back to the document. Uniform structured box values display their common value. The shadow visual editor initialises from supported existing pixel values, preserves inset and leaves unsupported expressions in the CSS editor.

See [component-suite audit](component-suite-audit.md) for native widget adoption and compatibility decisions. Native box/radius editors stage values and write only changed sides; advanced fallback is retained for references and expressions that the native control cannot represent.
