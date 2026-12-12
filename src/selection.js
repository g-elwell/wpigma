// Selection is UI context, not the persisted active preview or the published design.
export const canvasSelection = Object.freeze( { type: 'canvas' } );
export function normalizeSelection( selection ) {
	if (
		selection?.type === 'style-target' &&
		validStyleTarget( selection.target )
	) {
		return { type: 'style-target', target: [ ...selection.target ] };
	}
	if (
		[ 'tokens', 'global-styles', 'global-settings' ].includes(
			selection?.type
		)
	) {
		return { type: selection.type };
	}
	if ( typeof selection?.frameId !== 'string' || ! selection.frameId ) {
		return canvasSelection;
	}
	if ( selection.type === 'frame' ) {
		return { type: 'frame', frameId: selection.frameId };
	}
	if (
		selection.type === 'block' &&
		( selection.blockName || selection.element )
	) {
		const path =
			Array.isArray( selection.blockPath ) &&
			selection.blockPath.every(
				( i ) => Number.isInteger( i ) && i >= 0
			)
				? [ ...selection.blockPath ]
				: null;
		return {
			type: 'block',
			frameId: selection.frameId,
			blockName: selection.blockName || '',
			blockPath: path,
			element: selection.element || '',
		};
	}
	return canvasSelection;
}
export function selectionKey( selection ) {
	return JSON.stringify( normalizeSelection( selection ) );
}
export function validStyleTarget( target ) {
	return (
		Array.isArray( target ) &&
		target.length >= 2 &&
		[ 'blocks', 'elements' ].includes( target[ 0 ] ) &&
		target.every(
			( part ) =>
				typeof part === 'string' &&
				/^[a-zA-Z0-9_:/-]+$/.test( part ) &&
				! [ '__proto__', 'constructor', 'prototype' ].includes( part )
		)
	);
}

export function inspectorContext( selection, blockTab = 'styles' ) {
	switch ( selection.type ) {
		case 'frame':
			return { mode: 'frame', target: [], tabs: [] };
		case 'tokens':
			return { mode: 'tokens', target: [], tabs: [] };
		case 'global-styles':
			return {
				mode: 'styles',
				target: [],
				tabs: [ 'styles', 'settings' ],
			};
		case 'global-settings':
			return {
				mode: 'settings',
				target: [],
				tabs: [ 'styles', 'settings' ],
			};
		case 'style-target': {
			const target = selection.target;
			const tabs =
				target[ 0 ] === 'blocks' && target.length === 2
					? [ 'styles', 'settings' ]
					: [];
			return {
				mode:
					tabs.length && blockTab === 'settings'
						? 'settings'
						: 'styles',
				target,
				tabs,
			};
		}
		case 'block': {
			const mode =
				selection.blockName && blockTab === 'settings'
					? 'settings'
					: 'styles';
			const target = selection.blockName
				? [ 'blocks', selection.blockName ]
				: [ 'elements', selection.element ];
			return {
				mode,
				target,
				tabs: selection.blockName ? [ 'styles', 'settings' ] : [],
			};
		}
		default:
			return { mode: 'canvas', target: [], tabs: [] };
	}
}
export function sameBlockPath( a, b ) {
	return (
		Array.isArray( a ) &&
		Array.isArray( b ) &&
		a.length === b.length &&
		a.every( ( i, index ) => i === b[ index ] )
	);
}
export function isPathAncestor( ancestor, path ) {
	return (
		Array.isArray( path ) &&
		ancestor.length < path.length &&
		ancestor.every( ( i, index ) => i === path[ index ] )
	);
}
export function uniqueBlockPath( blocks, name, clientId ) {
	const matches = [];
	let exact = null;
	function visit( children, parent ) {
		children.forEach( ( block, index ) => {
			const path = [ ...parent, index ];
			if ( block.name === name ) {
				matches.push( path );
				if ( clientId && block.clientId === clientId ) {
					exact = path;
				}
			}
			if ( block.innerBlocks?.length ) {
				visit( block.innerBlocks, path );
			}
		} );
	}
	visit( blocks, [] );
	return exact || ( matches.length === 1 ? matches[ 0 ] : null );
}
