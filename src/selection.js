// Selection is UI context, not the persisted active preview or the published design.
export const canvasSelection = Object.freeze( { type: 'canvas' } );
export function normalizeSelection( selection ) {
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
// Keep disclosure state separate from selection and preserve manually opened branches.
export function revealFrameAncestors( expanded, selection, frameId ) {
	if ( selection.type !== 'block' || selection.frameId !== frameId ) {
		return expanded;
	}
	const path = selection.blockPath || [];
	const ancestors = [ '' ];
	for ( let depth = 1; depth < path.length; depth++ ) {
		ancestors.push( path.slice( 0, depth ).join( '/' ) );
	}
	if ( ancestors.every( ( key ) => expanded[ key ] ) ) {
		return expanded;
	}
	return {
		...expanded,
		...Object.fromEntries( ancestors.map( ( key ) => [ key, true ] ) ),
	};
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
