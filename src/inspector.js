import { Button, ColorPicker, SelectControl, TextControl, TextareaControl, ToggleControl, PanelBody, Notice } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { isObject, readPath, updatePreset, removePreset } from './document';

const styleGroups = {
	color: [ 'text', 'background', 'gradient' ],
	typography: [ 'fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration', 'textTransform', 'writingMode' ],
	spacing: [ 'blockGap', 'padding', 'margin' ],
	border: [ 'color', 'radius', 'style', 'width' ],
	outline: [ 'color', 'offset', 'style', 'width' ],
	dimensions: [ 'aspectRatio', 'minHeight' ],
	background: [ 'backgroundImage', 'backgroundPosition', 'backgroundSize', 'backgroundRepeat' ],
	filter: [ 'duotone' ],
};
const settingGroups = {
	color: [ 'background', 'text', 'link', 'custom', 'customGradient', 'defaultPalette', 'defaultGradients', 'defaultDuotone' ],
	typography: [ 'customFontSize', 'defaultFontSizes', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'textDecoration', 'textTransform', 'fluid' ],
	spacing: [ 'blockGap', 'margin', 'padding', 'customSpacingSize', 'defaultSpacingSizes', 'units', 'spacingScale' ],
	layout: [ 'contentSize', 'wideSize', 'allowEditing', 'allowCustomContentAndWideSize' ],
	border: [ 'color', 'radius', 'style', 'width' ],
	dimensions: [ 'aspectRatio', 'minHeight' ],
	position: [ 'sticky' ],
	background: [ 'backgroundImage', 'backgroundSize' ],
};
const label = ( name ) => name.replace( /([a-z])([A-Z])/g, '$1 $2' ).replace( /^./, ( first ) => first.toUpperCase() );
const colorFields = new Set( [ 'text', 'background', 'color' ] );
const objectFields = new Set( [ 'padding', 'margin', 'radius', 'backgroundImage', 'spacingScale', 'units', 'duotone', 'fluid', 'custom', 'palette', 'gradients', 'fontSizes', 'fontFamilies', 'presets', 'spacingSizes', 'viewport', 'blockVisibility' ] );

function JSONField( { title, value, onChange } ) {
	const [ text, setText ] = useState( JSON.stringify( value ?? {}, null, 2 ) );
	const [ error, setError ] = useState( '' );
	return <div className="wpigma-json-field">
		<TextareaControl label={ title } value={ text } onChange={ setText } rows={ 6 } />
		{ error && <Notice status="error" isDismissible={ false }>{ error }</Notice> }
		<Button variant="secondary" onClick={ () => { try { onChange( JSON.parse( text ) ); setError( '' ); } catch ( e ) { setError( e.message ); } } }>{ __( 'Apply JSON', 'wpigma' ) }</Button>
	</div>;
}

function Field( { name, path, document, effective, base, onChange, presets, schemaType } ) {
	const own = readPath( document, path );
	const inherited = readPath( base, path );
	const value = own === undefined ? ( readPath( effective, path ) ?? inherited ) : own;
	const [ showColor, setShowColor ] = useState( false );
	const isSetting = path[ 0 ] === 'settings';
	const isBoolean = typeof value === 'boolean' || ( isSetting && schemaType === 'boolean' ) || ( isSetting && value === undefined && ! [ 'contentSize', 'wideSize', 'mobile', 'tablet' ].includes( name ) && ! objectFields.has( name ) && schemaType !== 'string' );
	const isColor = ! isSetting && colorFields.has( name ) && path[ path.length - 2 ] !== 'typography';
	const complex = isObject( schemaType ) || Array.isArray( schemaType ) || isObject( value ) || Array.isArray( value ) || ( value === undefined && objectFields.has( name ) );
	const displayed = typeof value === 'number' || typeof value === 'string' ? String( value ) : '';
	const setValue = ( next ) => onChange( path, next );
	return <div className={ 'wpigma-field ' + ( complex || isColor ? 'is-complex' : 'is-compact' ) }>
		<div className="wpigma-field-heading"><strong>{ label( name ) }</strong><span className={ own === undefined ? 'wpigma-inherited' : 'wpigma-override' }>{ own === undefined ? __( 'Inherited / unset', 'wpigma' ) : __( 'Override', 'wpigma' ) }</span>{ own !== undefined && <Button size="small" variant="tertiary" onClick={ () => setValue( undefined ) }>{ __( 'Reset', 'wpigma' ) }</Button> }</div>
		{ isBoolean ? <ToggleControl label={ label( name ) } checked={ Boolean( value ) } onChange={ setValue } /> : complex ? <JSONField key={ JSON.stringify( value ) } title={ label( name ) } value={ value } onChange={ setValue } /> : <TextControl label={ label( name ) } hideLabelFromVision value={ displayed } onChange={ ( next ) => setValue( next === '' ? undefined : next ) } /> }
		{ isColor && <><div className="wpigma-color-tools"><Button variant="secondary" size="small" onClick={ () => setShowColor( ! showColor ) }>{ __( 'Pick colour', 'wpigma' ) }</Button>{ presets.length > 0 && <SelectControl label={ __( 'Colour token', 'wpigma' ) } hideLabelFromVision value="" options={ [ { label: __( 'Use token…', 'wpigma' ), value: '' }, ...presets.map( ( item ) => ( { label: item.name || item.slug, value: item.slug } ) ) ] } onChange={ ( slug ) => slug && setValue( 'var:preset|color|' + slug ) } /> }</div>{ showColor && <ColorPicker color={ /^#[a-f0-9]{3,8}$/i.test( displayed ) ? displayed : '#000000' } onChange={ setValue } enableAlpha /> }</> }
	</div>;
}

function presetList( data ) {
	if ( Array.isArray( data ) ) { return data; }
	if ( ! isObject( data ) ) { return []; }
	const bySlug = new Map();
	for ( const origin of [ 'default', 'theme', 'custom' ] ) {
		for ( const item of data[ origin ] || [] ) { bySlug.set( item.slug, item ); }
	}
	return [ ...bySlug.values() ];
}

const tokenTypes = [
	{ path: [ 'color', 'palette' ], name: 'Colours', field: 'color', initial: '#336699' },
	{ path: [ 'color', 'gradients' ], name: 'Gradients', field: 'gradient', initial: 'linear-gradient(90deg, #000, #fff)' },
	{ path: [ 'typography', 'fontSizes' ], name: 'Font sizes', field: 'size', initial: '1rem' },
	{ path: [ 'typography', 'fontFamilies' ], name: 'Font families', field: 'fontFamily', initial: 'system-ui' },
	{ path: [ 'spacing', 'spacingSizes' ], name: 'Spacing', field: 'size', initial: '1rem' },
	{ path: [ 'shadow', 'presets' ], name: 'Shadows', field: 'shadow', initial: '0 4px 12px #0003' },
];
function Tokens( { type, document, base, effective, onChange } ) {
	const path = [ 'settings', ...type.path ];
	const current = readPath( document, path );
	const list = Array.isArray( current ) ? current : Array.isArray( current?.custom ) ? current.custom : [];
	const all = presetList( readPath( effective, path ) || readPath( base, path ) );
	const [ slug, setSlug ] = useState( '' );
	const [ selected, setSelected ] = useState( '' );
	const items = [ ...new Map( [ ...all, ...list ].map( ( item ) => [ item.slug, item ] ) ).values() ];
	const [ error, setError ] = useState( '' );
	// Preserve origin structure in imported documents; new user presets use native custom origin.
	const save = ( next ) => onChange( path, Array.isArray( current ) ? next : { ...( current || {} ), custom: next } );
	return <PanelBody title={ type.name } initialOpen={ type.field === 'color' }>
		<p className="wpigma-muted">{ __( 'Theme and core presets are inherited. Draft changes create user presets with the same stable slug.', 'wpigma' ) }</p>
		{ type.field === 'color' && <div className="wpigma-palette-grid">{ items.map( ( item ) => <Button key={ item.slug } className={ 'wpigma-palette-tile ' + ( selected === item.slug ? 'is-selected' : '' ) } onClick={ () => setSelected( selected === item.slug ? '' : item.slug ) } aria-pressed={ selected === item.slug }><span className="wpigma-palette-colour" style={ { backgroundColor: item.color } } /><span>{ item.name || item.slug }</span><small>{ item.color }</small></Button> ) }</div> }
		{ items.filter( ( item ) => type.field !== 'color' || selected === item.slug ).map( ( item ) => {
			const own = list.find( ( entry ) => entry.slug === item.slug );
			return <div key={ item.slug } className="wpigma-token">
				<div className="wpigma-token-title">{ type.field === 'color' && <span className="wpigma-swatch" style={ { backgroundColor: item.color } } /> }<strong>{ item.name || item.slug }</strong><code>{ item.slug }</code></div>
				<TextControl label={ type.field } hideLabelFromVision value={ item[ type.field ] || '' } onChange={ ( value ) => save( updatePreset( list, item.slug, { ...item, [ type.field ]: value } ) ) } />
				{ type.field === 'color' && <ColorPicker color={ item.color || '#000000' } onChange={ ( color ) => save( updatePreset( list, item.slug, { ...item, color } ) ) } enableAlpha /> }
				{ own && <Button variant="tertiary" isDestructive size="small" onClick={ () => save( removePreset( list, item.slug ) ) }>{ __( 'Remove override', 'wpigma' ) }</Button> }
			</div>;
		} ) }
		<TextControl label={ __( 'New preset slug', 'wpigma' ) } value={ slug } onChange={ setSlug } />
		<Button variant="secondary" onClick={ () => { try { if ( all.some( ( item ) => item.slug === slug ) || list.some( ( item ) => item.slug === slug ) ) { throw new Error( 'This slug already exists.' ); } save( updatePreset( list, slug, { name: slug, [ type.field ]: type.initial } ) ); setSlug( '' ); setError( '' ); } catch ( e ) { setError( e.message ); } } }>{ __( 'Add token', 'wpigma' ) }</Button>
		{ error && <Notice status="error" isDismissible={ false }>{ error }</Notice> }
	</PanelBody>;
}
export default function Inspector( { target, mode, document, base, effective, onChange, schema } ) {
	const presets = presetList( readPath( effective, [ 'settings', 'color', 'palette' ] ) || readPath( base, [ 'settings', 'color', 'palette' ] ) );
	if ( mode === 'tokens' ) { return <>{ tokenTypes.map( ( type ) => <Tokens key={ type.name } type={ type } document={ document } base={ base } effective={ effective } onChange={ onChange } /> ) }<PanelBody title={ __( 'Custom variables', 'wpigma' ) } initialOpen={ false }><Field name="custom" path={ [ 'settings', 'custom' ] } document={ document } base={ base } effective={ effective } onChange={ onChange } presets={ presets } /></PanelBody></>; }
	const prefix = [ mode, ...target ];
	const fallback = mode === 'settings' ? settingGroups : styleGroups;
	const definitions = schema?.[ mode ] || Object.fromEntries( Object.entries( fallback ).map( ( [ group, fields ] ) => [ group, Object.fromEntries( fields.map( ( field ) => [ field, null ] ) ) ] ) );
	const groups = Object.entries( definitions ).filter( ( [ group, fields ] ) => isObject( fields ) && ! [ 'blocks', 'elements', 'variations' ].includes( group ) );
	const leaves = Object.entries( definitions ).filter( ( [ group, fields ] ) => ! isObject( fields ) && ! [ 'blocks', 'elements', 'variations' ].includes( group ) );
	return <>
		{ groups.map( ( [ group, fields ], index ) => <PanelBody title={ label( group ) } key={ group } initialOpen={ index < 2 }>
			{ Object.entries( fields ).filter( ( [ name, marker ] ) => ! target.length || marker !== 'top' ).map( ( [ name, marker ] ) => <Field key={ name } name={ name } path={ [ ...prefix, group, name ] } document={ document } effective={ effective } base={ base } onChange={ onChange } presets={ presets } schemaType={ marker } /> ) }
		</PanelBody> ) }
		{ leaves.length > 0 && <PanelBody title={ __( 'Additional properties', 'wpigma' ) } initialOpen={ false }>{ leaves.filter( ( [ name, marker ] ) => ( ! target.length || marker !== 'top' ) && ( ! target.length || ! [ 'viewport', 'blockVisibility' ].includes( name ) ) ).map( ( [ name, marker ] ) => <Field key={ name } name={ name } path={ [ ...prefix, name ] } document={ document } effective={ effective } base={ base } onChange={ onChange } presets={ presets } schemaType={ marker } /> ) }</PanelBody> }
		<PanelBody title={ __( 'Advanced target JSON', 'wpigma' ) } initialOpen={ false }><JSONField key={ JSON.stringify( readPath( document, prefix ) ) } title={ __( 'Overrides only', 'wpigma' ) } value={ readPath( document, prefix ) || {} } onChange={ ( next ) => { if ( ! isObject( next ) ) { throw new Error( 'Expected an object.' ); } onChange( prefix, next ); } } /></PanelBody>
	</>;
}
