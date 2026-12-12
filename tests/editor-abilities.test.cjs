const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );
const source = ( name ) => readFileSync( join( __dirname, '../src/' + name ), 'utf8' );
const url = ( value ) => 'data:text/javascript;base64,' + Buffer.from( value ).toString( 'base64' );
const modulePromise = import( url( source( 'editor-abilities.js' ).replace( "'./document'", JSON.stringify( url( source( 'document.js' ) ) ) ) ) );

test( 'contextual abilities share editor state, preserve draft identity and reject stale context', async () => {
	const { createEditorAbilityController } = await modulePromise;
	const original = { version: 3, settings: {}, styles: {} };
	let editor = { id: 42, name: 'Draft', savedName: 'Draft', document: original, savedDocument: original, undo: [] };
	let selected = { type: 'canvas' };
	const board = { active: 'one', frames: [ { id: 'one', name: 'One', source: 'composition', renderer: 'editor', width: 390, height: 600 } ] };
	const readers = {
		'pigment/design': { getEditor: () => editor, isBusy: () => false },
		'pigment/canvas': { getCanvas: () => board, getStatus: () => 'saved' },
		'pigment/selection': { getSelection: () => selected },
	};
	const writers = {
		'pigment/selection': { selectItem: ( id, next ) => { assert.equal( id, 42 ); selected = next; } },
		'pigment/design': {
			replaceDocument: ( next ) => { editor = { ...editor, document: next, undo: [ ...editor.undo, editor.document ] }; },
			undo: () => { editor = { ...editor, document: editor.undo.at( -1 ), undo: editor.undo.slice( 0, -1 ) }; },
		},
	};
	const controller = createEditorAbilityController( { select: ( key ) => readers[ key ], dispatch: ( key ) => writers[ key ] }, 'session' );
	const first = controller.context();
	const target = ( context ) => ( { draftId: context.draftId, expectedContext: context.contextVersion } );
	assert.equal( first.contextVersion, controller.context().contextVersion );
	const second = await controller.selectTarget( { ...target( first ), type: 'frame', frameId: 'one' } );
	assert.deepEqual( second.selection, { type: 'frame', frameId: 'one' } );
	assert.equal( second.activeFrameId, 'one' );
	await assert.rejects( controller.selectTarget( { ...target( first ), type: 'tokens' } ), /context changed/i );
	await assert.rejects( controller.selectTarget( { ...target( second ), type: 'frame', frameId: 'missing' } ), /not loaded/i );
	const third = await controller.editStyles( { ...target( second ), changes: [
		{ operation: 'set', path: [ 'styles', 'typography', 'fontSize' ], valueJson: '"18px"' },
		{ operation: 'set', path: [ 'styles', 'color', 'text' ], valueJson: '"#123456"' },
	] } );
	assert.equal( third.dirty, true );
	assert.equal( editor.undo.length, 1 );
	assert.deepEqual( editor.savedDocument, original );
	assert.equal( JSON.parse( third.document ).styles.typography.fontSize, '18px' );
	await assert.rejects( controller.editStyles( { ...target( second ), changes: [] } ), /context changed/i );
	const fourth = await controller.undo( target( third ) );
	assert.equal( fourth.dirty, false );
	editor = { ...editor, status: 'live' };
	const live = controller.context();
	assert.equal( live.designStatus, 'live' );
	await assert.rejects( controller.editStyles( { ...target( live ), changes: [] } ), /draft/i );
	await assert.rejects( controller.undo( target( live ) ), /draft/i );
	await controller.selectTarget( { ...target( live ), type: 'tokens' } );
	editor = { ...editor, id: 43 };
	await assert.rejects( controller.undo( target( fourth ) ), /context changed/i );
} );
