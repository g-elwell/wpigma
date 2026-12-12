import { readPath } from './document';

export function targetName( target, blocks = [] ) {
	const block = target[ 0 ] === 'blocks' ? target[ 1 ] : '';
	const name = block
		? blocks.find( ( item ) => item.name === block )?.title || block
		: '';
	const parts = block ? [ name ] : [];
	for ( const scope of [ 'variations', 'elements' ] ) {
		const index = target.indexOf( scope );
		if ( index !== -1 && target[ index + 1 ] ) {
			parts.push( target[ index + 1 ] );
		}
	}
	if ( ! parts.length ) {
		return '';
	}
	return parts
		.map( ( part ) => part.charAt( 0 ).toUpperCase() + part.slice( 1 ) )
		.join( ' / ' );
}

export function styleTargetCatalogue( blocks, schema, base, document ) {
	const elementNames = [
		...new Set( [
			...( schema?.elements || [] ),
			...Object.keys( readPath( base, [ 'styles', 'elements' ] ) || {} ),
			...Object.keys(
				readPath( document, [ 'styles', 'elements' ] ) || {}
			),
		] ),
	].sort();
	const variations = ( block ) =>
		[
			...new Set( [
				...( block.styles || [] ).map( ( item ) => item.name ),
				...Object.keys(
					readPath( base, [
						'styles',
						'blocks',
						block.name,
						'variations',
					] ) || {}
				),
				...Object.keys(
					readPath( document, [
						'styles',
						'blocks',
						block.name,
						'variations',
					] ) || {}
				),
			] ),
		].filter( Boolean );
	const element = ( prefix, name ) => ( {
		name,
		target: [ ...prefix, 'elements', name ],
	} );
	return {
		elements: elementNames.map( ( name ) => element( [], name ) ),
		blocks: blocks.map( ( block ) => {
			const target = [ 'blocks', block.name ];
			return {
				name: block.title || block.name,
				target,
				icon: block.icon,
				children: [
					...variations( block ).map( ( name ) => {
						const path = [ ...target, 'variations', name ];
						return {
							name,
							target: path,
							children: elementNames.map( ( item ) =>
								element( path, item )
							),
						};
					} ),
					...elementNames.map( ( name ) => element( target, name ) ),
				],
			};
		} ),
	};
}

export function targetContains( parent, child = [] ) {
	return parent.every( ( part, index ) => child[ index ] === part );
}

export function interactionTarget( target, state ) {
	const base = target.filter( ( part ) => ! part.startsWith( ':' ) );
	return state ? [ ...base, state ] : base;
}
