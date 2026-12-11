const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );
const modulePromise = import( 'data:text/javascript;base64,' + readFileSync( join( __dirname, '../src/selection.js' ) ).toString( 'base64' ) );
test( 'global and block selections expose Styles and Settings tabs', async () => {
	const { inspectorContext } = await modulePromise;
	for ( const [ type, mode ] of [ [ 'canvas', 'canvas' ], [ 'frame', 'frame' ], [ 'tokens', 'tokens' ] ] ) {
		assert.deepEqual( inspectorContext( { type }, 'settings' ), { mode, target: [], tabs: [] } );
	}
	assert.deepEqual( inspectorContext( { type: 'global-styles' } ), { mode: 'styles', target: [], tabs: [ 'styles', 'settings' ] } );
	assert.deepEqual( inspectorContext( { type: 'global-settings' } ), { mode: 'settings', target: [], tabs: [ 'styles', 'settings' ] } );
	const block = { type: 'block', frameId: 'f', blockName: 'core/heading', blockPath: [ 0, 1 ] };
	assert.deepEqual( inspectorContext( block ), { mode: 'styles', target: [ 'blocks', 'core/heading' ], tabs: [ 'styles', 'settings' ] } );
	assert.deepEqual( inspectorContext( block, 'settings' ).target, [ 'blocks', 'core/heading' ] );
	assert.equal( inspectorContext( { type: 'block', element: 'link' }, 'settings' ).mode, 'styles' );
} );
test( 'selection identity distinguishes repeated blocks and different frames', async () => {
	const { normalizeSelection, selectionKey, sameBlockPath, isPathAncestor } = await modulePromise;
	const block = { type: 'block', frameId: 'f', blockName: 'core/heading', blockPath: [ 0, 1 ] };
	assert.notEqual( selectionKey( block ), selectionKey( { ...block, blockPath: [ 0, 2 ] } ) );
	assert.notEqual( selectionKey( block ), selectionKey( { ...block, frameId: 'g' } ) );
	assert.deepEqual( normalizeSelection( { type: 'frame' } ), { type: 'canvas' } );
	assert.equal( sameBlockPath( null, null ), false );
	assert.equal( isPathAncestor( [ 0 ], [ 0, 1 ] ), true );
} );
test( 'preview hit testing never guesses which repeated block was clicked', async () => {
	const { uniqueBlockPath } = await modulePromise;
	const blocks = [ { name: 'core/group', innerBlocks: [ { name: 'core/heading', clientId: 'a' }, { name: 'core/heading', clientId: 'b' } ] } ];
	assert.equal( uniqueBlockPath( blocks, 'core/heading' ), null );
	assert.deepEqual( uniqueBlockPath( blocks, 'core/heading', 'b' ), [ 0, 1 ] );
	assert.deepEqual( uniqueBlockPath( blocks, 'core/group' ), [ 0 ] );
} );
test( 'disclosure reveals only frame and block ancestors without losing existing expansion', async () => {
	const { revealFrameAncestors } = await modulePromise;
	const initial = {};
	assert.equal( revealFrameAncestors( initial, { type: 'frame', frameId: 'f' }, 'f' ), initial );
	const block = { type: 'block', frameId: 'f', blockPath: [ 0, 1, 2 ] };
	assert.equal( revealFrameAncestors( initial, block, 'other' ), initial );
	const expanded = revealFrameAncestors( { '4': true }, block, 'f' );
	assert.deepEqual( expanded, { '': true, '0': true, '0/1': true, '4': true } );
	assert.equal( revealFrameAncestors( expanded, block, 'f' ), expanded );
	assert.deepEqual( revealFrameAncestors( {}, { ...block, blockPath: null }, 'f' ), { '': true } );
} );
