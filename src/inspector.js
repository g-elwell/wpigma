import {
	Button,
	TextControl,
	TextareaControl,
	ToggleControl,
	PanelBody,
	Notice,
	Popover,
	Modal,
	SearchControl,
} from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import './tokens.css';
import { NativeBorderField, supportsNativeBorder } from './ui/native';
import {
	PropertyRow,
	ChromeIcon,
	ColourField,
	ValueField,
	BoxField,
	UnitsField,
	DuotoneField,
	ImageValueField,
	StructuredSettingsField,
	PRESET_FIELDS,
	fieldDefinition,
} from './ui';
import {
	isObject,
	readPath,
	fieldValue,
	updatePreset,
	removePreset,
	tokenRows,
	writeTokenList,
} from './document';

const styleGroups = {
	color: [ 'text', 'background', 'gradient' ],
	typography: [
		'fontFamily',
		'fontSize',
		'fontStyle',
		'fontWeight',
		'lineHeight',
		'letterSpacing',
		'textAlign',
		'textDecoration',
		'textTransform',
		'writingMode',
		'textIndent',
		'textColumns',
		'textShadow',
	],
	spacing: [ 'blockGap', 'padding', 'margin' ],
	border: [
		'color',
		'radius',
		'style',
		'width',
		'top',
		'right',
		'bottom',
		'left',
	],
	outline: [ 'color', 'offset', 'style', 'width' ],
	dimensions: [ 'aspectRatio', 'width', 'height', 'minWidth', 'minHeight' ],
	background: [
		'backgroundImage',
		'backgroundPosition',
		'backgroundSize',
		'backgroundRepeat',
		'backgroundAttachment',
		'backgroundClip',
		'gradient',
	],
	filter: [ 'duotone' ],
};
const settingGroups = {
	color: [
		'background',
		'text',
		'link',
		'custom',
		'customGradient',
		'defaultPalette',
		'defaultGradients',
		'defaultDuotone',
	],
	typography: [
		'customFontSize',
		'defaultFontSizes',
		'fontStyle',
		'fontWeight',
		'letterSpacing',
		'lineHeight',
		'textDecoration',
		'textTransform',
		'fluid',
	],
	spacing: [
		'blockGap',
		'margin',
		'padding',
		'customSpacingSize',
		'defaultSpacingSizes',
		'units',
		'spacingScale',
	],
	layout: [
		'contentSize',
		'wideSize',
		'allowEditing',
		'allowCustomContentAndWideSize',
	],
	border: [ 'color', 'radius', 'style', 'width' ],
	dimensions: [ 'aspectRatio', 'minHeight' ],
	position: [ 'sticky' ],
	background: [ 'backgroundImage', 'backgroundSize' ],
};
const label = ( name ) =>
	name
		.replace( /([a-z])([A-Z])/g, '$1 $2' )
		.replace( /^./, ( first ) => first.toUpperCase() );
const objectFields = new Set( [
	'padding',
	'margin',
	'radius',
	'backgroundImage',
	'spacingScale',
	'units',
	'duotone',
	'fluid',
	'custom',
	'palette',
	'gradients',
	'fontSizes',
	'fontFamilies',
	'radiusSizes',
	'dimensionSizes',
	'aspectRatios',
	'textShadowPresets',
	'presets',
	'spacingSizes',
	'viewport',
	'blockVisibility',
] );

function JSONField( { title, value, onChange } ) {
	const [ text, setText ] = useState(
		JSON.stringify( value ?? {}, null, 2 )
	);
	const [ error, setError ] = useState( '' );
	return (
		<div className="pigment-json-field">
			<TextareaControl
				label={ title }
				value={ text }
				onChange={ setText }
				rows={ 6 }
			/>
			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ error }
				</Notice>
			) }
			<Button
				variant="secondary"
				onClick={ () => {
					try {
						onChange( JSON.parse( text ) );
						setError( '' );
					} catch ( e ) {
						setError( e.message );
					}
				} }
			>
				{ __( 'Apply JSON', 'pigment' ) }
			</Button>
		</div>
	);
}

function Field( {
	name,
	path,
	document,
	effective,
	base,
	onChange,
	presets,
	schemaType,
} ) {
	const own = readPath( document, path );
	const inherited = readPath( base, path );
	const group =
		path[ path.length - 2 ] === path[ 0 ] ||
		[ 'blocks', 'elements' ].includes( path[ path.length - 3 ] )
			? ''
			: path[ path.length - 2 ];
	const definition = fieldDefinition( path[ 0 ], group, name );
	const resolved = readPath( effective, path ) ?? inherited;
	const structured =
		[ 'box', 'radius', 'fluid', 'scale' ].includes( definition?.kind ) ||
		( path[ 0 ] === 'styles' &&
			group === 'border' &&
			[ 'top', 'right', 'bottom', 'left' ].includes( name ) );
	const value = structured
		? fieldValue( own, resolved, inherited )
		: ( own ?? resolved );
	const isColor = definition?.kind === 'colour';
	const selectedTokens = presets[ definition?.preset ] || [];
	const units =
		readPath( effective, [ 'settings', 'spacing', 'units' ] ) ||
		readPath( base, [ 'settings', 'spacing', 'units' ] );
	const complex =
		isObject( schemaType ) ||
		Array.isArray( schemaType ) ||
		isObject( value ) ||
		Array.isArray( value ) ||
		( value === undefined && objectFields.has( name ) );
	const displayed =
		typeof value === 'number' || typeof value === 'string'
			? String( value )
			: '';
	const setValue = ( next ) => onChange( path, next );
	let source = 'unset';
	if ( own !== undefined ) {
		source = 'override';
	} else if ( value !== undefined ) {
		source = 'inherited';
	}
	const nameLabel = label( name );
	let control;
	if (
		path[ 0 ] === 'styles' &&
		group === 'border' &&
		[ 'top', 'right', 'bottom', 'left' ].includes( name ) &&
		! value?.ref &&
		( value === undefined || isObject( value ) )
	) {
		if ( supportsNativeBorder( value, presets.color ) ) {
			control = (
				<NativeBorderField
					key={ JSON.stringify( value ) }
					label={ nameLabel }
					value={ value }
					own={ own }
					onChange={ setValue }
				/>
			);
		} else {
			control = (
				<div className="pigment-value-field">
					<ColourField
						label={ __( 'Colour', 'pigment' ) }
						value={ value?.color }
						tokens={ presets.color || [] }
						onChange={ ( next ) =>
							setValue( { ...( own || {} ), color: next } )
						}
					/>
					<ValueField
						label={ __( 'Width', 'pigment' ) }
						definition={ fieldDefinition(
							'styles',
							'border',
							'width'
						) }
						value={ value?.width }
						units={ units }
						onChange={ ( next ) =>
							setValue( { ...( own || {} ), width: next } )
						}
					/>
					<ValueField
						label={ __( 'Style', 'pigment' ) }
						definition={ fieldDefinition(
							'styles',
							'border',
							'style'
						) }
						value={ value?.style }
						onChange={ ( next ) =>
							setValue( { ...( own || {} ), style: next } )
						}
					/>
				</div>
			);
		}
	} else if (
		[ 'fluid', 'scale', 'setting-choice' ].includes( definition?.kind )
	) {
		control = (
			<StructuredSettingsField
				label={ nameLabel }
				kind={ definition.kind }
				value={ value }
				own={ own }
				onChange={ setValue }
			/>
		);
	} else if (
		definition?.kind === 'boolean' ||
		schemaType === 'boolean' ||
		typeof value === 'boolean'
	) {
		control = (
			<ToggleControl
				label={ nameLabel }
				hideLabelFromVision
				checked={ Boolean( value ) }
				onChange={ setValue }
			/>
		);
	} else if (
		( definition?.kind === 'radius' || definition?.kind === 'box' ) &&
		! value?.ref
	) {
		control = (
			<BoxField
				label={ nameLabel }
				value={ value }
				own={ own }
				definition={ definition }
				tokens={ selectedTokens }
				units={ units }
				onChange={ setValue }
			/>
		);
	} else if ( definition?.kind === 'units' ) {
		control = <UnitsField value={ value } onChange={ setValue } />;
	} else if (
		definition?.kind === 'duotone' &&
		( value === undefined || Array.isArray( value ) )
	) {
		control = (
			<DuotoneField
				colours={ presets.color || [] }
				label={ nameLabel }
				value={ value }
				tokens={ selectedTokens }
				onChange={ setValue }
			/>
		);
	} else if ( definition?.kind === 'image' && ! value?.ref ) {
		control = (
			<ImageValueField
				key={ JSON.stringify( value ) }
				label={ nameLabel }
				value={ value }
				onChange={ setValue }
			/>
		);
	} else if (
		! complex &&
		definition &&
		! isColor &&
		definition.kind !== 'image'
	) {
		control = (
			<ValueField
				label={ nameLabel }
				value={ value }
				definition={ definition }
				tokens={ selectedTokens }
				units={ units }
				onChange={ setValue }
			/>
		);
	} else if (
		complex ||
		( path[ 0 ] === 'styles' &&
			group === 'border' &&
			[ 'top', 'right', 'bottom', 'left' ].includes( name ) )
	) {
		control = (
			<details className="pigment-property-complex">
				<summary>{ __( 'Edit value (JSON)', 'pigment' ) }</summary>
				<JSONField
					key={ JSON.stringify( value ) }
					title={ nameLabel }
					value={ value }
					onChange={ setValue }
				/>
			</details>
		);
	} else if ( isColor ) {
		control = (
			<ColourField
				label={ nameLabel }
				value={ displayed }
				tokens={ presets.color || [] }
				onChange={ setValue }
			/>
		);
	} else {
		control = (
			<TextControl
				label={ nameLabel }
				hideLabelFromVision
				value={ displayed }
				onChange={ ( next ) =>
					setValue( next === '' ? undefined : next )
				}
			/>
		);
	}
	return (
		<PropertyRow
			name={ nameLabel }
			source={ source }
			onReset={
				own === undefined ? undefined : () => setValue( undefined )
			}
			wide={
				complex ||
				!! definition ||
				( group === 'border' &&
					[ 'top', 'right', 'bottom', 'left' ].includes( name ) )
			}
		>
			{ control }
		</PropertyRow>
	);
}

const tokenTypes = [
	{
		path: [ 'color', 'palette' ],
		name: __( 'Colours', 'pigment' ),
		field: 'color',
		initial: '#336699',
	},
	{
		path: [ 'color', 'gradients' ],
		name: __( 'Gradients', 'pigment' ),
		field: 'gradient',
		initial: 'linear-gradient(90deg, #000, #fff)',
	},
	{
		path: [ 'typography', 'fontSizes' ],
		name: __( 'Font sizes', 'pigment' ),
		field: 'size',
		initial: '1rem',
	},
	{
		path: [ 'typography', 'fontFamilies' ],
		name: __( 'Font families', 'pigment' ),
		field: 'fontFamily',
		initial: 'system-ui',
	},
	{
		path: [ 'spacing', 'spacingSizes' ],
		name: __( 'Spacing', 'pigment' ),
		field: 'size',
		initial: '1rem',
	},
	{
		path: [ 'shadow', 'presets' ],
		name: __( 'Shadows', 'pigment' ),
		field: 'shadow',
		initial: '0 4px 12px #0003',
	},
	{
		path: [ 'color', 'duotone' ],
		name: __( 'Duotone', 'pigment' ),
		field: 'colors',
		initial: [ '#222222', '#ffffff' ],
	},
	{
		path: [ 'border', 'radiusSizes' ],
		name: __( 'Border radii', 'pigment' ),
		field: 'size',
		initial: '8px',
		definition: { kind: 'radius', css: 'border-radius' },
	},
	{
		path: [ 'dimensions', 'dimensionSizes' ],
		name: __( 'Dimensions', 'pigment' ),
		field: 'size',
		initial: '100px',
		definition: { kind: 'dimension', css: 'width' },
	},
	{
		path: [ 'dimensions', 'aspectRatios' ],
		name: __( 'Aspect ratios', 'pigment' ),
		field: 'ratio',
		initial: '16/9',
		definition: { kind: 'preset', css: 'aspect-ratio' },
	},
	{
		path: [ 'typography', 'textShadowPresets' ],
		name: __( 'Text shadows', 'pigment' ),
		field: 'textShadow',
		initial: '1px 1px 2px #0003',
		definition: { kind: 'preset', css: 'text-shadow' },
	},
];
const originLabel = ( origin ) =>
	( {
		default: __( 'WordPress default', 'pigment' ),
		blocks: __( 'Block defaults', 'pigment' ),
		theme: __( 'Theme (resolved)', 'pigment' ),
		custom: __( 'Design override', 'pigment' ),
	} )[ origin ];
const displayToken = ( value ) =>
	Array.isArray( value ) ? value.join( ' / ' ) : String( value ?? '' );

function TokenPreview( { type, item } ) {
	const value = item[ type.field ];
	const safeGradient =
		typeof value === 'string' &&
		/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test( value ) &&
		! /url\s*\(/i.test( value );
	const size = typeof value === 'string' ? value : undefined;
	let style = {};
	let content = null;
	if ( type.field === 'color' ) {
		style = { backgroundColor: value };
	} else if ( type.field === 'gradient' ) {
		style = { backgroundImage: safeGradient ? value : undefined };
	} else if ( type.field === 'fontFamily' ) {
		content = (
			<span style={ { fontFamily: value, fontSize: '24px' } }>Aa</span>
		);
	} else if ( type.field === 'size' && type.path[ 0 ] === 'typography' ) {
		content = <span style={ { fontSize: size, lineHeight: 1.1 } }>Aa</span>;
	} else if ( type.field === 'size' ) {
		content = (
			<span
				className="pigment-spacing-sample"
				style={ { width: size } }
			/>
		);
	} else if ( type.field === 'shadow' ) {
		content = (
			<span
				className="pigment-shadow-sample"
				style={ { boxShadow: value } }
			/>
		);
	} else if ( type.field === 'colors' ) {
		content = (
			<span className="pigment-duotone-sample">
				{ ( Array.isArray( value ) ? value : [] ).map(
					( color, index ) => (
						<span
							key={ index }
							style={ { backgroundColor: color } }
						/>
					)
				) }
			</span>
		);
	}
	return (
		<span
			aria-hidden="true"
			className={ 'pigment-token-preview is-' + type.path.join( '-' ) }
			style={ style }
		>
			{ content }
		</span>
	);
}

function Tokens( { type, document, base, onChange, panel } ) {
	const path = [ 'settings', ...type.path ];
	const current = readPath( document, path );
	const custom = Array.isArray( current?.custom ) ? current.custom : [];
	const list = Array.isArray( current ) ? current : custom;
	const rows = tokenRows( readPath( base, path ), current );
	const [ slug, setSlug ] = useState( '' );
	const [ selected, setSelected ] = useState( '' );
	const [ anchor, setAnchor ] = useState( null );
	const [ narrow, setNarrow ] = useState(
		() => window.matchMedia( '(max-width: 900px)' ).matches
	);
	useEffect( () => {
		const media = window.matchMedia( '(max-width: 900px)' );
		const change = () => setNarrow( media.matches );
		media.addEventListener( 'change', change );
		return () => media.removeEventListener( 'change', change );
	}, [] );
	const close = () => {
		setSelected( '' );
		setAnchor( null );
	};
	const TokenEditor = narrow ? Modal : Popover;
	const [ error, setError ] = useState( '' );
	const save = ( next ) => onChange( path, writeTokenList( current, next ) );
	const row = rows.find( ( entry ) => entry.item.slug === selected );
	const item = row?.item;
	const inherited = row?.layers
		.filter( ( layer ) => layer.origin !== 'custom' )
		.at( -1 );
	const change = ( changes ) =>
		save( updatePreset( list, item.slug, { ...item, ...changes } ) );
	return (
		<PanelBody title={ type.name } { ...panel }>
			<div className="pigment-token-section-meta">
				<span>
					{ rows.length } { __( 'tokens', 'pigment' ) }
				</span>
				<span>{ __( 'Select to edit', 'pigment' ) }</span>
			</div>
			<div className="pigment-palette-grid pigment-token-grid">
				{ rows.map( ( entry ) => (
					<Button
						key={ entry.item.slug }
						className={
							'pigment-palette-tile ' +
							( selected === entry.item.slug
								? 'is-selected'
								: '' )
						}
						onClick={ ( event ) => {
							if ( selected === entry.item.slug ) {
								close();
							} else {
								setAnchor( event.currentTarget );
								setSelected( entry.item.slug );
							}
						} }
						aria-pressed={ selected === entry.item.slug }
					>
						<TokenPreview type={ type } item={ entry.item } />
						<span>{ entry.item.name || entry.item.slug }</span>
						<small
							title={ displayToken( entry.item[ type.field ] ) }
						>
							{ displayToken( entry.item[ type.field ] ) }
						</small>
						<small className="pigment-token-origin">
							{ originLabel( entry.origin ) }
						</small>
					</Button>
				) ) }
			</div>
			{ item && (
				<TokenEditor
					{ ...( narrow
						? {
								title: __( 'Edit token', 'pigment' ),
								onRequestClose: close,
								className: 'pigment-token-sheet',
							}
						: {
								anchor,
								placement: 'left-start',
								onClose: close,
								className: 'pigment-token-popover',
							} ) }
				>
					<div className="pigment-token pigment-token-detail">
						<div className="pigment-token-title">
							<strong>{ item.name || item.slug }</strong>
							<code>{ item.slug }</code>
							<Button
								className="pigment-token-close"
								label={ __( 'Close token editor', 'pigment' ) }
								onClick={ close }
							>
								×
							</Button>
						</div>
						<TextControl
							label={ __( 'Name', 'pigment' ) }
							value={ item.name || '' }
							onChange={ ( name ) => change( { name } ) }
						/>
						{ type.field === 'colors' &&
							( Array.isArray( item.colors )
								? item.colors
								: []
							).map( ( color, index ) => (
								<ColourField
									key={ index }
									label={
										__( 'Colour', 'pigment' ) +
										' ' +
										( index + 1 )
									}
									value={ color }
									allowTokens={ false }
									inline
									onChange={ ( value ) =>
										change( {
											colors: item.colors.map(
												( existing, position ) =>
													position === index
														? value
														: existing
											),
										} )
									}
								/>
							) ) }
						{ type.field === 'color' && (
							<ColourField
								label={ __( 'Value', 'pigment' ) }
								value={ item.color }
								allowTokens={ false }
								inline
								onChange={ ( color ) => change( { color } ) }
							/>
						) }
						{ ! [ 'color', 'colors' ].includes( type.field ) && (
							<ValueField
								label={ __( 'Value', 'pigment' ) }
								value={ item[ type.field ] }
								definition={
									type.definition || {
										kind:
											type.field === 'size'
												? 'dimension'
												: 'preset',
										css: {
											gradient: 'background-image',
											fontFamily: 'font-family',
											shadow: 'box-shadow',
											size:
												type.path[ 0 ] === 'typography'
													? 'font-size'
													: 'padding',
										}[ type.field ],
									}
								}
								allowTokens={ false }
								onChange={ ( value ) =>
									change( { [ type.field ]: value } )
								}
							/>
						) }
						<div className="pigment-token-layers">
							<strong>
								{ __( 'Source layers', 'pigment' ) }
							</strong>
							{ [ ...row.layers ].reverse().map( ( layer ) => (
								<div key={ layer.origin }>
									<span>
										{ originLabel( layer.origin ) }
										{ layer.origin === row.origin
											? ' · ' + __( 'Current', 'pigment' )
											: '' }
									</span>
									<code>
										{ displayToken(
											layer.item[ type.field ]
										) }
									</code>
								</div>
							) ) }
						</div>
						{ row.origin === 'custom' && (
							<Button
								variant="secondary"
								isDestructive={ ! inherited }
								onClick={ () => {
									save( removePreset( list, item.slug ) );
									if ( ! inherited ) {
										close();
									}
								} }
							>
								{ inherited
									? __(
											'Reset to inherited value',
											'pigment'
										)
									: __( 'Remove token', 'pigment' ) }
							</Button>
						) }
					</div>
				</TokenEditor>
			) }
			<div className="pigment-token-create">
				<TextControl
					label={ __( 'New preset slug', 'pigment' ) }
					value={ slug }
					onChange={ setSlug }
				/>
				<Button
					variant="secondary"
					disabled={ ! slug.trim() }
					onClick={ ( event ) => {
						try {
							if (
								rows.some(
									( entry ) => entry.item.slug === slug
								)
							) {
								throw new Error(
									__( 'This slug already exists.', 'pigment' )
								);
							}
							save(
								updatePreset( list, slug, {
									name: slug,
									[ type.field ]: type.initial,
								} )
							);
							setAnchor( event.currentTarget );
							setSelected( slug );
							setSlug( '' );
							setError( '' );
						} catch ( e ) {
							setError( e.message );
						}
					} }
				>
					<ChromeIcon name="plus" />
					{ __( 'Add token', 'pigment' ) }
				</Button>
			</div>
			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ error }
				</Notice>
			) }
		</PanelBody>
	);
}
export default function Inspector( {
	target,
	mode,
	document,
	base,
	effective,
	onChange,
	schema,
	panelExpansion,
	setPanelExpansion,
} ) {
	const [ localExpansion, setLocalExpansion ] = useState( {} );
	const expanded = panelExpansion ?? localExpansion;
	const setExpanded = setPanelExpansion ?? setLocalExpansion;
	const [ search, setSearch ] = useState( '' );
	const query = search.trim().toLowerCase();
	const panel = ( name, reveal = false ) => {
		const key = mode + ':' + name;
		return {
			opened: reveal || !! expanded[ key ],
			onToggle: ( opened ) => {
				if ( ! reveal ) {
					setExpanded( ( current ) => ( {
						...current,
						[ key ]: opened,
					} ) );
				}
			},
		};
	};
	const matches = ( group, name ) =>
		! query ||
		( label( group ) + ' ' + label( name ) )
			.toLowerCase()
			.includes( query );
	const presets = Object.fromEntries(
		Object.entries( PRESET_FIELDS ).map( ( [ type, metadata ] ) => {
			const root = [ 'settings', ...metadata.path ];
			const scoped = [ 'settings', ...target, ...metadata.path ];
			const global = tokenRows(
				readPath( base, root ) || readPath( effective, root ),
				readPath( document, root )
			);
			const local = target.length
				? tokenRows(
						readPath( base, scoped ) ||
							readPath( effective, scoped ),
						readPath( document, scoped )
					)
				: [];
			const items = new Map(
				[ ...global, ...local ].map( ( row ) => [
					row.item.slug,
					row.item,
				] )
			);
			return [ type, [ ...items.values() ] ];
		} )
	);
	if ( mode === 'tokens' ) {
		return (
			<>
				{ tokenTypes
					.filter(
						( type ) =>
							! schema?.settings ||
							( readPath(
								schema.settings,
								type.path.slice( 0, 1 )
							) &&
								Object.hasOwn(
									readPath(
										schema.settings,
										type.path.slice( 0, 1 )
									),
									type.path[ 1 ]
								) )
					)
					.map( ( type ) => (
						<Tokens
							key={ type.name }
							type={ type }
							panel={ panel( type.path.join( '/' ) ) }
							document={ document }
							base={ base }
							effective={ effective }
							onChange={ onChange }
						/>
					) ) }
				<PanelBody
					title={ __( 'Custom variables', 'pigment' ) }
					{ ...panel( 'custom' ) }
				>
					<Field
						name="custom"
						path={ [ 'settings', 'custom' ] }
						document={ document }
						base={ base }
						effective={ effective }
						onChange={ onChange }
						presets={ presets }
					/>
				</PanelBody>
			</>
		);
	}
	const prefix = [ mode, ...target ];
	const fallback = mode === 'settings' ? settingGroups : styleGroups;
	const definitions = schema?.[ mode ] || {
		...( mode === 'styles' ? { shadow: null, css: null } : {} ),
		...Object.fromEntries(
			Object.entries( fallback ).map( ( [ group, fields ] ) => [
				group,
				Object.fromEntries(
					fields.map( ( field ) => [ field, null ] )
				),
			] )
		),
	};
	const groups = Object.entries( definitions ).filter(
		( [ group, fields ] ) =>
			isObject( fields ) &&
			! [ 'blocks', 'elements', 'variations' ].includes( group ) &&
			Object.entries( fields ).some(
				( [ name, marker ] ) =>
					( ! target.length || marker !== 'top' ) &&
					matches( group, name )
			)
	);
	const leaves = Object.entries( definitions ).filter(
		( [ group, fields ] ) =>
			! isObject( fields ) &&
			! [ 'blocks', 'elements', 'variations' ].includes( group ) &&
			matches( '', group )
	);
	return (
		<>
			<div className="pigment-property-search">
				<SearchControl
					label={ __( 'Search properties', 'pigment' ) }
					value={ search }
					onChange={ setSearch }
					__nextHasNoMarginBottom
				/>
			</div>
			{ query && ! groups.length && ! leaves.length && (
				<p className="pigment-muted pigment-property-search">
					{ __( 'No matching properties.', 'pigment' ) }
				</p>
			) }
			{ groups.map( ( [ group, fields ] ) => (
				<PanelBody
					title={ label( group ) }
					key={ group }
					{ ...panel( group, !! query ) }
				>
					{ Object.entries( fields )
						.filter(
							( [ name, marker ] ) =>
								( ! target.length || marker !== 'top' ) &&
								matches( group, name )
						)
						.map( ( [ name, marker ] ) => (
							<Field
								key={ name }
								name={ name }
								path={ [ ...prefix, group, name ] }
								document={ document }
								effective={ effective }
								base={ base }
								onChange={ onChange }
								presets={ presets }
								schemaType={ marker }
							/>
						) ) }
				</PanelBody>
			) ) }
			{ leaves.length > 0 && (
				<PanelBody
					title={ __( 'Additional properties', 'pigment' ) }
					{ ...panel( 'additional', !! query ) }
				>
					{ leaves
						.filter(
							( [ name, marker ] ) =>
								( ! target.length || marker !== 'top' ) &&
								( ! target.length ||
									! [
										'viewport',
										'blockVisibility',
									].includes( name ) )
						)
						.map( ( [ name, marker ] ) => (
							<Field
								key={ name }
								name={ name }
								path={ [ ...prefix, name ] }
								document={ document }
								effective={ effective }
								base={ base }
								onChange={ onChange }
								presets={ presets }
								schemaType={ marker }
							/>
						) ) }
				</PanelBody>
			) }
			<PanelBody
				title={ __( 'Advanced target JSON', 'pigment' ) }
				{ ...panel( 'advanced' ) }
			>
				<JSONField
					key={ JSON.stringify( readPath( document, prefix ) ) }
					title={ __( 'Overrides only', 'pigment' ) }
					value={ readPath( document, prefix ) || {} }
					onChange={ ( next ) => {
						if ( ! isObject( next ) ) {
							throw new Error( 'Expected an object.' );
						}
						onChange( prefix, next );
					} }
				/>
			</PanelBody>
		</>
	);
}
