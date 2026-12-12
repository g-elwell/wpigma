import {
	AlignmentMatrixControl,
	BoxControl,
	ComboboxControl,
	FontSizePicker,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Compatibility adapter.
	__experimentalUnitControl as UnitControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Compatibility adapter.
	__experimentalNumberControl as NumberControl,
	Button,
	DuotonePicker,
	TextControl,
	BorderControl,
} from '@wordpress/components';
import { __experimentalBorderRadiusControl as BorderRadiusControl } from '@wordpress/block-editor'; // eslint-disable-line import/no-unresolved, @wordpress/no-unsafe-wp-apis
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { boxOverride, boxValues } from '../document';

/* All experimental WordPress imports are contained in this adapter.
 * Keep application state, token identity and the Apply boundary here. */

export function NativeNumber( { label, value, units, onChange, dimension } ) {
	if ( ! dimension && typeof NumberControl === 'undefined' ) {
		return (
			<TextControl
				label={ label }
				type="number"
				value={ value }
				onChange={ onChange }
			/>
		);
	}
	if ( dimension && typeof UnitControl === 'undefined' ) {
		return (
			<TextControl
				label={ label }
				value={ value }
				onChange={ onChange }
			/>
		);
	}
	if ( ! dimension ) {
		return (
			<NumberControl
				label={ label }
				value={ value }
				step={ 1 }
				onChange={ ( next ) => onChange( String( next ?? '' ) ) }
				__next40pxDefaultSize
			/>
		);
	}
	return (
		<UnitControl
			label={ label }
			value={ value }
			units={ units.map( ( unit ) => ( {
				value: unit,
				label: unit || __( 'Unitless', 'pigment' ),
				default: 0,
				step: unit === 'px' ? 1 : 0.1,
			} ) ) }
			onChange={ ( next ) => onChange( String( next ?? '' ) ) }
			step="any"
			__next40pxDefaultSize
		/>
	);
}

const positionMap = {
	'left top': 'top left',
	'center top': 'top center',
	'right top': 'top right',
	'left center': 'center left',
	'center center': 'center center',
	'right center': 'center right',
	'left bottom': 'bottom left',
	'center bottom': 'bottom center',
	'right bottom': 'bottom right',
};
export function PositionField( { label, value, onChange } ) {
	const normalized =
		positionMap[ value ] ||
		( value === 'center' ? 'center center' : undefined );
	return (
		<div className="pigment-native-position">
			<AlignmentMatrixControl
				label={ label }
				value={ normalized }
				width={ 132 }
				onChange={ ( next ) => {
					const match = Object.entries( positionMap ).find(
						( [ , position ] ) => position === next
					);
					if ( match ) {
						onChange( match[ 0 ] );
					} else if ( next === 'center' ) {
						onChange( 'center center' );
					}
				} }
			/>
		</div>
	);
}

/* Slug mode is available in the pinned 6.9 package. The callback also
 * supplies the selected item; never infer a slug by matching a size. */
export function FontPresetField( { slug, tokens, onChange } ) {
	return (
		<FontSizePicker
			fontSizes={ tokens }
			value={ slug }
			valueMode="slug"
			disableCustomFontSizes
			withReset={ false }
			__next40pxDefaultSize
			onChange={ ( next, item ) => {
				if ( item?.slug ) {
					onChange( 'var:preset|font-size|' + item.slug );
				}
			} }
		/>
	);
}

export function SearchSelect( {
	label,
	value,
	options,
	onChange,
	allowReset = false,
} ) {
	const [ query, setQuery ] = useState( '' );
	const filtered = options.filter(
		( option ) =>
			option.value === value ||
			option.label.toLowerCase().includes( query.toLowerCase() )
	);
	if ( value && ! options.some( ( option ) => option.value === value ) ) {
		filtered.unshift( { label: value, value } );
	}
	return (
		<ComboboxControl
			label={ label }
			value={ value || null }
			options={ filtered }
			allowReset={ allowReset }
			onFilterValueChange={ setQuery }
			onChange={ ( next ) => {
				if ( next !== undefined && next !== null ) {
					onChange( next );
				} else if ( allowReset ) {
					onChange( '' );
				}
			} }
			__next40pxDefaultSize
		/>
	);
}

const sides = [ 'top', 'right', 'bottom', 'left' ];
const corners = [ 'topLeft', 'topRight', 'bottomRight', 'bottomLeft' ];
const simpleLength = /^(?:-?\d*\.?\d+(?:px|em|rem|%|vw|vh|ch|vmin|vmax)|0)$/;

export function supportsNativeBox( value, definition, tokens = [], units ) {
	if ( definition.axes ) {
		return false;
	}
	const radius = definition.kind === 'radius';
	const keys = radius ? corners : sides;
	if (
		radius &&
		( typeof BorderRadiusControl === 'undefined' ||
			tokens.length ||
			( Array.isArray( units ) &&
				units.some(
					( unit ) => ! [ 'px', 'em', 'rem' ].includes( unit )
				) ) )
	) {
		return false;
	}
	if (
		value &&
		typeof value === 'object' &&
		Object.keys( value ).some( ( key ) => ! keys.includes( key ) )
	) {
		return false;
	}
	return Object.values( boxValues( value, keys ) ).every( ( item ) => {
		if ( item === undefined ) {
			return true;
		}
		if ( typeof item !== 'string' && item !== 0 ) {
			return false;
		}
		const literal = String( item );
		if ( radius ) {
			return /^(?:\d*\.?\d+(?:px|em|rem)|0)$/.test( literal );
		}
		return (
			simpleLength.test( literal ) ||
			tokens.some(
				( token ) => literal === 'var:preset|spacing|' + token.slug
			)
		);
	} );
}

export function NativeBoxField( {
	label,
	value,
	own,
	definition,
	tokens = [],
	units,
	onChange,
} ) {
	const radius = definition.kind === 'radius';
	const keys = radius ? corners : sides;
	const initial = boxValues( value, keys );
	const [ draft, setDraft ] = useState( initial );
	const changed = keys.some( ( key ) => draft[ key ] !== initial[ key ] );
	const presetProps = tokens.length
		? {
				presets: tokens.map( ( token ) => ( {
					name: token.name || token.slug,
					slug: token.slug,
					value: token.size,
				} ) ),
				presetKey: 'spacing',
			}
		: {};
	const unitOptions = units?.map( ( unit ) => ( {
		label: unit,
		value: unit,
	} ) );
	return (
		<div className="pigment-native-box pigment-value-field">
			{ radius ? (
				<BorderRadiusControl
					values={ draft }
					presets={ {} }
					onChange={ setDraft }
				/>
			) : (
				<BoxControl
					label={ label }
					values={ draft }
					onChange={ setDraft }
					allowReset={ false }
					units={ unitOptions }
					inputProps={ {
						min: definition.css === 'margin' ? -Infinity : 0,
					} }
					__next40pxDefaultSize
					{ ...presetProps }
				/>
			) }
			<Button
				variant="primary"
				disabled={ ! changed }
				onClick={ () =>
					onChange(
						boxOverride(
							own,
							value,
							draft,
							keys,
							definition.css === 'padding'
						)
					)
				}
			>
				{ __( 'Apply value', 'pigment' ) }
			</Button>
		</div>
	);
}

export function NativeDuotoneField( {
	label,
	value,
	tokens = [],
	colours = [],
	onChange,
} ) {
	const [ draft, setDraft ] = useState(
		Array.isArray( value ) ? value : undefined
	);
	return (
		<div className="pigment-value-field">
			<DuotonePicker
				aria-label={ label }
				colorPalette={ colours }
				duotonePalette={ tokens }
				value={ draft }
				onChange={ setDraft }
				unsetable={ false }
				clearable={ false }
			/>
			<Button
				variant="primary"
				disabled={
					! Array.isArray( draft ) ||
					JSON.stringify( draft ) === JSON.stringify( value )
				}
				onClick={ () => onChange( draft ) }
			>
				{ __( 'Apply colours', 'pigment' ) }
			</Button>
		</div>
	);
}

/* Native BorderControl returns literal colours and may normalise the width.
 * Only use it for representable literal borders without palette tokens. */
const borderKeys = [ 'color', 'width', 'style' ];

export function supportsNativeBorder( value, tokens = [] ) {
	return (
		! tokens.length &&
		( value === undefined ||
			( value &&
				typeof value === 'object' &&
				Object.keys( value ).every( ( key ) =>
					borderKeys.includes( key )
				) &&
				( value.color === undefined ||
					( ! /var\s*\(/i.test( value.color ) &&
						window.CSS.supports( 'color', value.color ) ) ) &&
				( value.width === undefined ||
					simpleLength.test( String( value.width ) ) ) &&
				( value.style === undefined ||
					[ 'solid', 'dotted', 'dashed' ].includes(
						value.style
					) ) ) )
	);
}

export function NativeBorderField( { label, value, own, onChange } ) {
	const initial = value || {};
	const [ draft, setDraft ] = useState( initial );
	const changed = borderKeys.filter(
		( key ) => draft[ key ] !== initial[ key ]
	);
	const apply = () => {
		const result = { ...own };
		for ( const key of changed ) {
			if ( draft[ key ] === undefined ) {
				delete result[ key ];
			} else {
				result[ key ] = draft[ key ];
			}
		}
		onChange( Object.keys( result ).length ? result : undefined );
	};
	return (
		<div className="pigment-value-field">
			<BorderControl
				label={ label }
				colors={ [] }
				value={ draft }
				onChange={ ( next ) => setDraft( next || {} ) }
				shouldSanitizeBorder={ false }
				enableAlpha
				__next40pxDefaultSize
			/>
			<Button
				variant="primary"
				disabled={ ! changed.length }
				onClick={ apply }
			>
				{ __( 'Apply border', 'pigment' ) }
			</Button>
		</div>
	);
}
