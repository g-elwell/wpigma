const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );
const modulePromise = import( 'data:text/javascript;base64,' + readFileSync( join( __dirname, '../src/document.js' ) ).toString( 'base64' ) );
const doc = () => ( { version: 3, settings: {}, styles: { typography: { lineHeight: '1.5' }, future: { untouched: true } } } );
test( 'changes only the requested override, preserving unknown properties', async () => {
	const { editDocument } = await modulePromise;
	const original = doc();
	const next = editDocument( original, [ 'styles', 'typography', 'fontSize' ], '20px' );
	assert.deepEqual( next.styles.typography, { lineHeight: '1.5', fontSize: '20px' } );
	assert.equal( original.styles.typography.fontSize, undefined );
	assert.equal( next.styles.future, original.styles.future );
} );
test( 'reset removes override and prunes empty paths', async () => {
	const { editDocument } = await modulePromise;
	const initial = { version: 3, settings: {}, styles: { blocks: { 'core/button': { color: { text: '#fff' } } } } };
	assert.deepEqual( editDocument( initial, [ 'styles', 'blocks', 'core/button', 'color', 'text' ], undefined ), { version: 3, settings: {}, styles: {} } );
} );
test( 'array replacement never merges by index', async () => {
	const { editDocument } = await modulePromise;
	const initial = { version: 3, settings: { color: { palette: [ { slug: 'a' }, { slug: 'b' } ] } }, styles: {} };
	assert.deepEqual( editDocument( initial, [ 'settings', 'color', 'palette' ], [ { slug: 'b' } ] ).settings.color.palette, [ { slug: 'b' } ] );
} );
test( 'preset changes identify entries by slug, not array index', async () => {
	const { updatePreset, removePreset } = await modulePromise;
	const initial = [ { slug: 'a', color: 'red' }, { slug: 'b', color: 'blue', custom: true } ];
	assert.deepEqual( updatePreset( initial, 'b', { color: 'green' } ), [ { slug: 'a', color: 'red' }, { slug: 'b', color: 'green', custom: true } ] );
	assert.deepEqual( removePreset( initial, 'a' ), [ initial[ 1 ] ] );
	assert.throws( () => updatePreset( initial, 'Bad Slug', {} ) );
} );
test( 'JSON round trip and stable equality preserve object and array shapes', async () => {
	const { parseDocument, stableJSON } = await modulePromise;
	assert.deepEqual( parseDocument( JSON.stringify( doc() ), 3 ), doc() );
	assert.equal( stableJSON( { a: 1, b: 2 } ), stableJSON( { b: 2, a: 1 } ) );
	assert.notEqual( stableJSON( [] ), stableJSON( {} ) );
	assert.throws( () => parseDocument( '{"version":2,"styles":{},"settings":{}}', 3 ) );
	assert.throws( () => parseDocument( '{"version":3,"styles":[],"settings":{}}', 3 ) );
} );
test( 'literal block names and custom keys work; unsafe paths are rejected', async () => {
	const { editDocument, readPath } = await modulePromise;
	const next = editDocument( doc(), [ 'settings', 'custom', 'key.with.dots' ], 0 );
	assert.equal( readPath( next, [ 'settings', 'custom', 'key.with.dots' ] ), 0 );
	assert.throws( () => editDocument( doc(), [ 'styles', '__proto__', 'polluted' ], true ) );
	assert.equal( {}.polluted, undefined );
} );
test( 'new draft has no native post ID or revision until saved', async () => {
	const { fromRecord, dirty } = await modulePromise;
	const editor = fromRecord( { id: 42, revision: 'live-hash', document: JSON.stringify( doc() ) }, 'Draft A' );
	assert.equal( editor.id, 0 );
	assert.equal( editor.revision, null );
	assert.equal( editor.status, 'draft' );
	assert.equal( dirty( editor ), false );
	assert.equal( dirty( { ...editor, name: 'Draft B' } ), true );
} );
test( 'token rows retain all source layers and reflect edits immediately', async () => {
	const { tokenRows } = await modulePromise;
	const base = { default: [ { slug: 'primary', color: 'black' } ], theme: [ { slug: 'primary', color: 'red' } ] };
	const current = [ { slug: 'primary', color: 'blue' }, { slug: 'new', color: 'pink' } ];
	const rows = tokenRows( base, current );
	assert.equal( rows[0].item.color, 'blue' );
	assert.deepEqual( rows[0].layers.map( ( layer ) => layer.origin ), [ 'default', 'theme', 'custom' ] );
	assert.equal( tokenRows( base, [] )[0].item.color, 'red' );
	assert.equal( rows[1].origin, 'custom' );
} );
test( 'reset drops empty overrides and preserves other origin arrays', async () => {
	const { writeTokenList } = await modulePromise;
	assert.equal( writeTokenList( [ { slug: 'a' } ], [] ), undefined );
	assert.equal( writeTokenList( { custom: [ { slug: 'a' } ] }, [] ), undefined );
	assert.deepEqual( writeTokenList( { theme: [ { slug: 'a' } ], custom: [] }, [] ), { theme: [ { slug: 'a' } ] } );
	assert.deepEqual( writeTokenList( undefined, [ { slug: 'new' } ] ), [ { slug: 'new' } ] );
} );

test( 'structured field display retains inherited siblings without writing them', async () => {
	const { fieldValue, editDocument } = await modulePromise;
	const own = { top: '12px' };
	const effective = { top: '8px', right: '16px', bottom: '8px', left: '16px' };
	assert.deepEqual( fieldValue( own, effective ), { ...effective, top: '12px' } );
	const updated = editDocument( doc(), [ 'styles', 'spacing', 'padding' ], own );
	assert.deepEqual( updated.styles.spacing.padding, { top: '12px' } );
	assert.deepEqual( fieldValue( { ref: 'native' }, effective ), { ref: 'native' } );
	assert.equal( fieldValue( '0px', effective ), '0px' );
} );

test( 'native box control writes only changed sides and preserves scalar siblings', async () => {
	const { boxOverride, boxValues } = await modulePromise;
	const sides = [ 'top', 'right', 'bottom', 'left' ];
	const effective = { top: '8px', right: '16px', bottom: '8px', left: '16px' };
	assert.deepEqual( boxOverride( undefined, effective, { ...effective, top: '12px' }, sides ), { top: '12px' } );
	assert.deepEqual( boxOverride( undefined, '8px', { ...boxValues( '8px', sides ), top: '12px' }, sides ), { top: '12px', right: '8px', bottom: '8px', left: '8px' } );
	assert.deepEqual( boxOverride( { top: '8px' }, effective, { ...effective, top: undefined }, sides ), undefined );
	assert.equal( boxOverride( undefined, '8px', boxValues( '16px', sides ), sides ), '16px' );
	assert.equal( boxOverride( undefined, effective, effective, sides ), undefined );
} );


test( 'local agent changes use the existing document operations and reject ambiguous paths', async () => {
	const { applyLocalStyleChanges } = await modulePromise;
	const original = doc();
	const next = applyLocalStyleChanges( original, [
		{ operation: 'set', path: [ 'styles', 'typography', 'fontSize' ], valueJson: '"18px"' },
		{ operation: 'reset', path: [ 'styles', 'typography', 'lineHeight' ] },
	] );
	assert.deepEqual( next.styles.typography, { fontSize: '18px' } );
	assert.deepEqual( next.styles.future, original.styles.future );
	assert.equal( original.styles.typography.lineHeight, '1.5' );
	assert.throws( () => applyLocalStyleChanges( original, [
		{ operation: 'set', path: [ 'styles', 'typography', 'lineHeight', 'bad' ], valueJson: '1' },
	] ) );
	assert.throws( () => applyLocalStyleChanges( original, [
		{ operation: 'set', path: [ 'styles', 'x' ], valueJson: '{"__proto__":{"bad":true}}' },
	] ) );
	assert.throws( () => applyLocalStyleChanges( original, [
		{ operation: 'set', path: [ 'version', 'bad' ], valueJson: '1' },
	] ) );
	assert.throws( () => applyLocalStyleChanges( original, [
		{ operation: 'set', path: [ 'styles', 'css' ], valueJson: '"</style><script>"' },
	] ) );
	assert.deepEqual( applyLocalStyleChanges( original, [
		{ operation: 'reset', path: [ 'styles', 'missing', 'leaf' ] },
	] ), original );
} );
