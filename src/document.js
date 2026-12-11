/*
 * Immutable document operations. Native WordPress resolves all design inheritance.
 * Paths are arrays so block names and custom token keys remain literal.
 */
export const isObject = ( value ) =>
	value !== null && typeof value === 'object' && ! Array.isArray( value );
const forbidden = new Set( [ '__proto__', 'constructor', 'prototype' ] );
export function readPath( document, path ) {
	return path.reduce(
		( value, key ) =>
			value && Object.hasOwn( value, key ) ? value[ key ] : undefined,
		document
	);
}
export function writePath( document, path, value ) {
	if ( ! path.length || path.some( ( key ) => forbidden.has( key ) ) ) {
		throw new Error( 'Invalid document path.' );
	}
	const [ key, ...rest ] = path;
	const result = { ...( isObject( document ) ? document : {} ) };
	if ( rest.length ) {
		const child = writePath( result[ key ], rest, value );
		if ( value === undefined && Object.keys( child ).length === 0 ) {
			delete result[ key ];
		} else {
			result[ key ] = child;
		}
	} else if ( value === undefined ) {
		delete result[ key ];
	} else {
		result[ key ] = value;
	}
	return result;
}
export function editDocument( document, path, value ) {
	const result = writePath( document, path, value );
	return {
		...result,
		settings: result.settings || {},
		styles: result.styles || {},
	};
}
export function parseDocument( text, version ) {
	const doc = JSON.parse( text );
	if (
		! isObject( doc ) ||
		doc.version !== version ||
		! isObject( doc.settings ) ||
		! isObject( doc.styles ) ||
		Object.keys( doc ).some(
			( key ) => ! [ 'version', 'settings', 'styles' ].includes( key )
		)
	) {
		throw new Error(
			'Expected the current version, settings and styles objects only.'
		);
	}
	return doc;
}
export function stableJSON( value ) {
	if ( Array.isArray( value ) ) {
		return '[' + value.map( stableJSON ).join( ',' ) + ']';
	}
	if ( isObject( value ) ) {
		return (
			'{' +
			Object.keys( value )
				.sort()
				.map(
					( key ) =>
						JSON.stringify( key ) + ':' + stableJSON( value[ key ] )
				)
				.join( ',' ) +
			'}'
		);
	}
	return JSON.stringify( value );
}
export function updatePreset( list, slug, changes ) {
	if ( ! /^[a-z0-9][a-z0-9-]*$/.test( slug ) ) {
		throw new Error(
			'Use a lowercase preset slug with letters, numbers or hyphens.'
		);
	}
	const existing = list.find( ( item ) => item.slug === slug );
	return existing
		? list.map( ( item ) =>
				item.slug === slug ? { ...item, ...changes, slug } : item
			)
		: [ ...list, { ...changes, slug } ];
}
export function removePreset( list, slug ) {
	return list.filter( ( item ) => item.slug !== slug );
}
export function dirty( editor ) {
	return (
		!! editor &&
		( editor.name !== editor.savedName ||
			stableJSON( editor.document ) !==
				stableJSON( editor.savedDocument ) )
	);
}
export function fromRecord( record, name ) {
	const document = JSON.parse( record.document );
	return {
		id: name ? 0 : record.id,
		status: name ? 'draft' : record.status || 'draft',
		name: name || record.name,
		document,
		savedDocument: document,
		savedName: name || record.name,
		revision: name ? null : record.revision,
		baseRevision: name ? record.revision : record.baseRevision,
		undo: [],
		redo: [],
	};
}

/**
 * Resolve preset rows from the immutable base and current user document.
 * @param {Object|Array} base    Base preset data.
 * @param {Object|Array} current Current user preset data.
 */
export function tokenRows( base, current ) {
	const rows = new Map();
	const add = ( items, origin ) => {
		if ( ! Array.isArray( items ) ) {
			return;
		}
		for ( const item of items ) {
			if ( ! item || typeof item.slug !== 'string' ) {
				continue;
			}
			const row = rows.get( item.slug ) || { layers: [] };
			rows.set( item.slug, {
				...row,
				item,
				origin,
				layers: [ ...row.layers, { origin, item } ],
			} );
		}
	};
	if ( Array.isArray( base ) ) {
		add( base, 'theme' );
	} else {
		for ( const origin of [ 'default', 'blocks', 'theme' ] ) {
			add( base?.[ origin ], origin );
		}
	}
	add( Array.isArray( current ) ? current : current?.custom, 'custom' );
	return [ ...rows.values() ];
}

/**
 * Preserve native array/origin shape and remove empty custom layers on reset.
 * @param {Object|Array} current Existing preset data.
 * @param {Array}        next    Updated custom presets.
 */
export function writeTokenList( current, next ) {
	if ( Array.isArray( current ) || current === undefined ) {
		return next.length ? next : undefined;
	}
	const result = { ...current };
	if ( next.length ) {
		result.custom = next;
	} else {
		delete result.custom;
	}
	return Object.keys( result ).length ? result : undefined;
}

/* Display effective structured values without copying inherited entries
 * into the editable document. Arrays and native references are atomic. */
export function fieldValue( own, effective, inherited ) {
	const resolved = effective ?? inherited;
	if ( own === undefined ) {
		return resolved;
	}
	if (
		isObject( own ) &&
		isObject( resolved ) &&
		! own.ref &&
		! resolved.ref
	) {
		return { ...resolved, ...own };
	}
	return own;
}

/* Normalize a native scalar or side map for display only. */
export function boxValues( value, keys ) {
	return Object.fromEntries(
		keys.map( ( key ) => [ key, isObject( value ) ? value[ key ] : value ] )
	);
}

/* Native controls emit all displayed sides. Write only changed sides,
 * retaining inherited siblings unless expanding an existing scalar. */
export function boxOverride( own, value, next, keys, forceObject = false ) {
	const initial = boxValues( value, keys );
	const changed = keys.filter( ( key ) => next[ key ] !== initial[ key ] );
	if ( ! changed.length ) {
		return own;
	}
	if (
		! forceObject &&
		! isObject( own ) &&
		! isObject( value ) &&
		keys.every( ( key ) => next[ key ] === next[ keys[ 0 ] ] )
	) {
		return next[ keys[ 0 ] ];
	}
	let result = {};
	if ( isObject( own ) ) {
		result = { ...own };
	} else if (
		own !== undefined ||
		( value !== undefined && ! isObject( value ) )
	) {
		result = boxValues( own ?? value, keys );
	}
	for ( const key of changed ) {
		if ( next[ key ] === undefined ) {
			delete result[ key ];
		} else {
			result[ key ] = next[ key ];
		}
	}
	return Object.keys( result ).length ? result : undefined;
}

/**
 * Apply an agent's batch to the current unsaved user layer using the editor's
 * immutable operations. Reject ambiguous paths instead of replacing parents.
 *
 * @param {Object} document Current draft document.
 * @param {Array}  changes  Ordered set/reset operations.
 * @return {Object} The complete candidate document.
 */
export function applyLocalStyleChanges( document, changes ) {
	if (
		! Array.isArray( changes ) ||
		! changes.length ||
		changes.length > 100
	) {
		throw new Error( 'Provide between one and 100 style changes.' );
	}
	let next = document;
	for ( const change of changes ) {
		const { path, operation, valueJson } = change;
		if (
			! Array.isArray( path ) ||
			path.length < 2 ||
			path.length > 16 ||
			! [ 'settings', 'styles' ].includes( path[ 0 ] ) ||
			path.some(
				( key ) =>
					typeof key !== 'string' ||
					! key.length ||
					key.length > 200 ||
					forbidden.has( key )
			) ||
			! [ 'set', 'reset' ].includes( operation )
		) {
			throw new Error( 'Invalid style operation or path.' );
		}
		let parent = next;
		let missing = false;
		for ( const key of path.slice( 0, -1 ) ) {
			if ( ! Object.hasOwn( parent, key ) ) {
				missing = true;
				break;
			}
			parent = parent[ key ];
			if ( ! isObject( parent ) ) {
				throw new Error(
					'Replace arrays or scalar values as a whole.'
				);
			}
		}
		if ( operation === 'reset' ) {
			if ( ! missing && Object.hasOwn( parent, path.at( -1 ) ) ) {
				next = editDocument( next, path, undefined );
			}
			continue;
		}
		if ( typeof valueJson !== 'string' || valueJson.length > 1048576 ) {
			throw new Error( 'Set requires a JSON-encoded value under 1 MB.' );
		}
		const value = JSON.parse( valueJson, ( key, item ) => {
			if ( forbidden.has( key ) ) {
				throw new Error( 'Invalid object key.' );
			}
			return item;
		} );
		next = editDocument( next, path, value );
	}
	const json = JSON.stringify( next );
	if (
		new TextEncoder().encode( json ).length > 1048576 ||
		/<\/?(?:style|script)(?:[\s>/]|$)/i.test( json )
	) {
		throw new Error(
			'Draft exceeds the size limit or contains unsafe HTML.'
		);
	}
	return parseDocument( json, document.version );
}
