import {
	Button,
	ColorPicker,
	SelectControl,
	TextControl,
	TextareaControl,
	ToggleControl,
	PanelBody,
	Notice,
	Popover,
	Modal,
} from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import './tokens.css';
import { PropertyRow, ChromeIcon } from './ui';
import {
	isObject,
	readPath,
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
	],
	spacing: [ 'blockGap', 'padding', 'margin' ],
	border: [ 'color', 'radius', 'style', 'width' ],
	outline: [ 'color', 'offset', 'style', 'width' ],
	dimensions: [ 'aspectRatio', 'minHeight' ],
	background: [
		'backgroundImage',
		'backgroundPosition',
		'backgroundSize',
		'backgroundRepeat',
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
const colorFields = new Set( [ 'text', 'background', 'color' ] );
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
		<div className="wpigma-json-field">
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
				{ __( 'Apply JSON', 'wpigma' ) }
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
	const value =
		own === undefined ? ( readPath( effective, path ) ?? inherited ) : own;
	const [ showColor, setShowColor ] = useState( false );
	const isSetting = path[ 0 ] === 'settings';
	const isBoolean =
		typeof value === 'boolean' ||
		( isSetting && schemaType === 'boolean' ) ||
		( isSetting &&
			value === undefined &&
			! [ 'contentSize', 'wideSize', 'mobile', 'tablet' ].includes(
				name
			) &&
			! objectFields.has( name ) &&
			schemaType !== 'string' );
	const isColor =
		! isSetting &&
		colorFields.has( name ) &&
		path[ path.length - 2 ] !== 'typography';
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
	if ( isBoolean ) {
		control = (
			<ToggleControl
				label={ nameLabel }
				hideLabelFromVision
				checked={ Boolean( value ) }
				onChange={ setValue }
			/>
		);
	} else if ( complex ) {
		control = (
			<details className="wpigma-property-complex">
				<summary>{ __( 'Edit value (JSON)', 'wpigma' ) }</summary>
				<JSONField
					key={ JSON.stringify( value ) }
					title={ nameLabel }
					value={ value }
					onChange={ setValue }
				/>
			</details>
		);
	} else {
		control = (
			<div className={ isColor ? 'wpigma-colour-value' : undefined }>
				{ isColor && (
					<span
						className="wpigma-property-swatch"
						aria-hidden="true"
						style={ {
							backgroundColor: /^#[a-f0-9]{3,8}$/i.test(
								displayed
							)
								? displayed
								: undefined,
						} }
					/>
				) }
				<TextControl
					label={ nameLabel }
					hideLabelFromVision
					value={ displayed }
					onChange={ ( next ) =>
						setValue( next === '' ? undefined : next )
					}
				/>
			</div>
		);
	}
	return (
		<PropertyRow
			name={ nameLabel }
			source={ source }
			onReset={
				own === undefined ? undefined : () => setValue( undefined )
			}
			wide={ complex || isColor }
		>
			{ control }
			{ isColor && (
				<>
					<div className="wpigma-color-tools">
						<Button
							variant="secondary"
							size="small"
							aria-expanded={ showColor }
							onClick={ () => setShowColor( ! showColor ) }
						>
							{ __( 'Pick colour', 'wpigma' ) }
						</Button>
						{ presets.length > 0 && (
							<SelectControl
								label={ __( 'Colour token', 'wpigma' ) }
								hideLabelFromVision
								value=""
								options={ [
									{
										label: __( 'Use token…', 'wpigma' ),
										value: '',
									},
									...presets.map( ( item ) => ( {
										label: item.name || item.slug,
										value: item.slug,
									} ) ),
								] }
								onChange={ ( slug ) =>
									slug &&
									setValue( 'var:preset|color|' + slug )
								}
							/>
						) }
					</div>
					{ showColor && (
						<ColorPicker
							color={
								/^#[a-f0-9]{3,8}$/i.test( displayed )
									? displayed
									: '#000000'
							}
							onChange={ setValue }
							enableAlpha
						/>
					) }
				</>
			) }
		</PropertyRow>
	);
}

function presetList( data ) {
	if ( Array.isArray( data ) ) {
		return data;
	}
	if ( ! isObject( data ) ) {
		return [];
	}
	const bySlug = new Map();
	for ( const origin of [ 'default', 'theme', 'custom' ] ) {
		for ( const item of data[ origin ] || [] ) {
			bySlug.set( item.slug, item );
		}
	}
	return [ ...bySlug.values() ];
}

const tokenTypes = [
	{
		path: [ 'color', 'palette' ],
		name: __( 'Colours', 'wpigma' ),
		field: 'color',
		initial: '#336699',
	},
	{
		path: [ 'color', 'gradients' ],
		name: __( 'Gradients', 'wpigma' ),
		field: 'gradient',
		initial: 'linear-gradient(90deg, #000, #fff)',
	},
	{
		path: [ 'typography', 'fontSizes' ],
		name: __( 'Font sizes', 'wpigma' ),
		field: 'size',
		initial: '1rem',
	},
	{
		path: [ 'typography', 'fontFamilies' ],
		name: __( 'Font families', 'wpigma' ),
		field: 'fontFamily',
		initial: 'system-ui',
	},
	{
		path: [ 'spacing', 'spacingSizes' ],
		name: __( 'Spacing', 'wpigma' ),
		field: 'size',
		initial: '1rem',
	},
	{
		path: [ 'shadow', 'presets' ],
		name: __( 'Shadows', 'wpigma' ),
		field: 'shadow',
		initial: '0 4px 12px #0003',
	},
	{
		path: [ 'color', 'duotone' ],
		name: __( 'Duotone', 'wpigma' ),
		field: 'colors',
		initial: [ '#222222', '#ffffff' ],
	},
];
const originLabel = ( origin ) =>
	( {
		default: __( 'WordPress default', 'wpigma' ),
		blocks: __( 'Block defaults', 'wpigma' ),
		theme: __( 'Theme (resolved)', 'wpigma' ),
		custom: __( 'Design override', 'wpigma' ),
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
			<span className="wpigma-spacing-sample" style={ { width: size } } />
		);
	} else if ( type.field === 'shadow' ) {
		content = (
			<span
				className="wpigma-shadow-sample"
				style={ { boxShadow: value } }
			/>
		);
	} else if ( type.field === 'colors' ) {
		content = (
			<span className="wpigma-duotone-sample">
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
			className={ 'wpigma-token-preview is-' + type.path.join( '-' ) }
			style={ style }
		>
			{ content }
		</span>
	);
}

function Tokens( { type, document, base, onChange } ) {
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
		<PanelBody title={ type.name } initialOpen={ type.field === 'color' }>
			<div className="wpigma-token-section-meta">
				<span>
					{ rows.length } { __( 'tokens', 'wpigma' ) }
				</span>
				<span>{ __( 'Select to edit', 'wpigma' ) }</span>
			</div>
			<div className="wpigma-palette-grid wpigma-token-grid">
				{ rows.map( ( entry ) => (
					<Button
						key={ entry.item.slug }
						className={
							'wpigma-palette-tile ' +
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
						<small className="wpigma-token-origin">
							{ originLabel( entry.origin ) }
						</small>
					</Button>
				) ) }
			</div>
			{ item && (
				<TokenEditor
					{ ...( narrow
						? {
								title: __( 'Edit token', 'wpigma' ),
								onRequestClose: close,
								className: 'wpigma-token-sheet',
							}
						: {
								anchor,
								placement: 'left-start',
								onClose: close,
								className: 'wpigma-token-popover',
							} ) }
				>
					<div className="wpigma-token wpigma-token-detail">
						<div className="wpigma-token-title">
							<strong>{ item.name || item.slug }</strong>
							<code>{ item.slug }</code>
							<Button
								className="wpigma-token-close"
								label={ __( 'Close token editor', 'wpigma' ) }
								onClick={ close }
							>
								×
							</Button>
						</div>
						<TextControl
							label={ __( 'Name', 'wpigma' ) }
							value={ item.name || '' }
							onChange={ ( name ) => change( { name } ) }
						/>
						{ type.field === 'colors' ? (
							( Array.isArray( item.colors )
								? item.colors
								: []
							).map( ( color, index ) => (
								<TextControl
									key={ index }
									label={
										__( 'Colour', 'wpigma' ) +
										' ' +
										( index + 1 )
									}
									value={ color }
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
							) )
						) : (
							<TextControl
								label={ __( 'Value', 'wpigma' ) }
								value={ displayToken( item[ type.field ] ) }
								onChange={ ( value ) =>
									change( { [ type.field ]: value } )
								}
							/>
						) }
						{ type.field === 'color' && (
							<ColorPicker
								color={ item.color || '#000000' }
								onChange={ ( color ) => change( { color } ) }
								enableAlpha
							/>
						) }
						<div className="wpigma-token-layers">
							<strong>{ __( 'Source layers', 'wpigma' ) }</strong>
							{ [ ...row.layers ].reverse().map( ( layer ) => (
								<div key={ layer.origin }>
									<span>
										{ originLabel( layer.origin ) }
										{ layer.origin === row.origin
											? ' · ' + __( 'Current', 'wpigma' )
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
									? __( 'Reset to inherited value', 'wpigma' )
									: __( 'Remove token', 'wpigma' ) }
							</Button>
						) }
					</div>
				</TokenEditor>
			) }
			<div className="wpigma-token-create">
				<TextControl
					label={ __( 'New preset slug', 'wpigma' ) }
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
									__( 'This slug already exists.', 'wpigma' )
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
					{ __( 'Add token', 'wpigma' ) }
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
} ) {
	const presets = presetList(
		readPath( effective, [ 'settings', 'color', 'palette' ] ) ||
			readPath( base, [ 'settings', 'color', 'palette' ] )
	);
	if ( mode === 'tokens' ) {
		return (
			<>
				{ tokenTypes.map( ( type ) => (
					<Tokens
						key={ type.name }
						type={ type }
						document={ document }
						base={ base }
						effective={ effective }
						onChange={ onChange }
					/>
				) ) }
				<PanelBody
					title={ __( 'Custom variables', 'wpigma' ) }
					initialOpen={ false }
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
	const definitions =
		schema?.[ mode ] ||
		Object.fromEntries(
			Object.entries( fallback ).map( ( [ group, fields ] ) => [
				group,
				Object.fromEntries(
					fields.map( ( field ) => [ field, null ] )
				),
			] )
		);
	const groups = Object.entries( definitions ).filter(
		( [ group, fields ] ) =>
			isObject( fields ) &&
			! [ 'blocks', 'elements', 'variations' ].includes( group )
	);
	const leaves = Object.entries( definitions ).filter(
		( [ group, fields ] ) =>
			! isObject( fields ) &&
			! [ 'blocks', 'elements', 'variations' ].includes( group )
	);
	return (
		<>
			{ groups.map( ( [ group, fields ], index ) => (
				<PanelBody
					title={ label( group ) }
					key={ group }
					initialOpen={ index < 2 }
				>
					{ Object.entries( fields )
						.filter(
							( [ , marker ] ) =>
								! target.length || marker !== 'top'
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
					title={ __( 'Additional properties', 'wpigma' ) }
					initialOpen={ false }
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
				title={ __( 'Advanced target JSON', 'wpigma' ) }
				initialOpen={ false }
			>
				<JSONField
					key={ JSON.stringify( readPath( document, prefix ) ) }
					title={ __( 'Overrides only', 'wpigma' ) }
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
