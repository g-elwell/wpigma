/**
 * Immutable document operations. Native WordPress resolves all design inheritance.
 * Paths are arrays so block names and custom token keys remain literal.
 */
export const isObject = ( value ) => value !== null && typeof value === 'object' && ! Array.isArray( value );
const forbidden = new Set( [ '__proto__', 'constructor', 'prototype' ] );
export function readPath( document, path ) {
	return path.reduce( ( value, key ) => value && Object.hasOwn( value, key ) ? value[ key ] : undefined, document );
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
	return { ...result, settings: result.settings || {}, styles: result.styles || {} };
}
export function parseDocument( text, version ) {
	const doc = JSON.parse( text );
	if ( ! isObject( doc ) || doc.version !== version || ! isObject( doc.settings ) || ! isObject( doc.styles ) || Object.keys( doc ).some( ( key ) => ! [ 'version', 'settings', 'styles' ].includes( key ) ) ) {
		throw new Error( 'Expected the current version, settings and styles objects only.' );
	}
	return doc;
}
export function stableJSON( value ) {
	if ( Array.isArray( value ) ) {
		return '[' + value.map( stableJSON ).join( ',' ) + ']';
	}
	if ( isObject( value ) ) {
		return '{' + Object.keys( value ).sort().map( ( key ) => JSON.stringify( key ) + ':' + stableJSON( value[ key ] ) ).join( ',' ) + '}';
	}
	return JSON.stringify( value );
}
export function updatePreset( list, slug, changes ) {
	if ( ! /^[a-z0-9][a-z0-9-]*$/.test( slug ) ) {
		throw new Error( 'Use a lowercase preset slug with letters, numbers or hyphens.' );
	}
	const existing = list.find( ( item ) => item.slug === slug );
	return existing ? list.map( ( item ) => item.slug === slug ? { ...item, ...changes, slug } : item ) : [ ...list, { ...changes, slug } ];
}
export function removePreset( list, slug ) {
	return list.filter( ( item ) => item.slug !== slug );
}
export function dirty( editor ) {
	return !! editor && ( editor.name !== editor.savedName || stableJSON( editor.document ) !== stableJSON( editor.savedDocument ) );
}
export function fromRecord( record, name ) {
	const document = JSON.parse( record.document );
	return { id: name ? 0 : record.id, name: name || record.name, document, savedDocument: document, savedName: name || record.name, revision: name ? null : record.revision, baseRevision: name ? record.revision : record.baseRevision, undo: [], redo: [] };
}
