const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );
const modulePromise = import( 'data:text/javascript;base64,' + readFileSync( join( __dirname, '../src/frames.js' ) ).toString( 'base64' ) );
test( 'frame source and renderer are independent and dimensions survive zoom', async () => {
 const { initialCanvas, makeFrame, changeCanvas } = await modulePromise;
 const start = initialCanvas();
 const frame = makeFrame( 'mobile', { source: 'template', renderer: 'frontend', width: 390, height: 844, record: 'theme//single' } );
 let canvas = changeCanvas( start, { type: 'add', frame } );
 canvas = changeCanvas( canvas, { type: 'zoom', zoom: 20 } );
 canvas = changeCanvas( canvas, { type: 'mode', mode: 'canvas' } );
 assert.deepEqual( canvas.frames[1], frame );
 assert.equal( canvas.zoom, 20 );
 assert.equal( start.frames.length, 1 );
} );
test( 'duplicate content and renderer changes do not affect the original', async () => {
 const { initialCanvas, makeFrame, changeCanvas } = await modulePromise;
 let canvas = initialCanvas();
 canvas = changeCanvas( canvas, { type: 'add', frame: makeFrame( 'copy', { ...canvas.frames[0], id: 'copy', markup: '<!-- wp:paragraph /-->' } ) } );
 canvas = changeCanvas( canvas, { type: 'update', id: 'copy', patch: { renderer: 'frontend', width: 390 } } );
 assert.equal( canvas.frames[0].renderer, 'editor' );
 assert.equal( canvas.frames[1].width, 390 );
 assert.equal( canvas.frames[1].markup, '<!-- wp:paragraph /-->' );
} );
test( 'empty canvas remains empty and active selection is repaired on deletion', async () => {
 const { initialCanvas, changeCanvas, normalizeCanvas } = await modulePromise;
 const empty = changeCanvas( initialCanvas(), { type: 'remove', id: 'style-book' } );
 assert.equal( empty.active, '' );
 assert.deepEqual( normalizeCanvas( JSON.parse( JSON.stringify( empty ) ) ).frames, [] );
} );
test( 'unknown types and invalid dimensions are normalised and duplicate IDs dropped', async () => {
 const { normalizeCanvas, makeFrame } = await modulePromise;
 const frame = makeFrame( 'one', { width: 10000, height: -1, x: -20, source: 'bogus', renderer: 'bogus' } );
 assert.equal( frame.width, 1920 ); assert.equal( frame.height, 120 ); assert.equal( frame.x, 0 ); assert.equal( frame.source, 'style-book' );
 const canvas = normalizeCanvas( { version: 1, mode: 'canvas', zoom: 0, active: 'missing', frames: [ frame, frame ] } );
 assert.equal( canvas.frames.length, 1 ); assert.equal( canvas.active, 'one' ); assert.equal( canvas.zoom, 10 );
} );
test( 'canvas cap and URL mode constraint are enforced', async () => {
 const { makeFrame, initialCanvas, changeCanvas, MAX_FRAMES } = await modulePromise;
 let canvas = initialCanvas();
 for ( let i = 0; i < MAX_FRAMES + 2; i++ ) canvas = changeCanvas( canvas, { type: 'add', frame: makeFrame( 'frame-' + i ) } );
 assert.equal( canvas.frames.length, MAX_FRAMES );
 assert.equal( makeFrame( 'url', { source: 'url', renderer: 'editor' } ).renderer, 'frontend' );
} );

test( 'fit selection ignores its absolute board position and preserves viewport size', async () => {
 const { fitFrames, makeFrame } = await modulePromise;
 const frame = makeFrame( 'distant', { width: 1000, height: 600, x: 20000, y: 18000 } );
 assert.equal( fitFrames( [ frame ], 1048, 710 ), 100 );
 assert.equal( fitFrames( [ frame ], 524, 355 ), 50 );
 assert.equal( frame.width, 1000 );
 assert.equal( fitFrames( [ frame ], 1, 1 ), 10 );
} );

test( 'auto height follows the native preview measurement only at its current viewport width', async () => {
	const { makeFrame, frameHeight, normalizeFrame } = await modulePromise;
	const frame = makeFrame( 'auto', { width: 768, height: 600 } );
	assert.equal( frame.heightMode, 'auto' );
	assert.equal( frameHeight( frame, { width: 768, height: 329.5 } ), 330 );
	assert.equal( frameHeight( frame, { width: 390, height: 900 } ), 600 );
	assert.equal( frameHeight( frame ), 600 );
	assert.equal( frameHeight( frame, { width: 768, height: 40 } ), 120 );
	assert.equal( frameHeight( { ...frame, renderer: 'frontend' }, { width: 768, height: 900 } ), 600 );
	assert.equal( frameHeight( { ...frame, heightMode: 'fixed' }, { width: 768, height: 900 } ), 600 );
	assert.equal( normalizeFrame( { ...frame, heightMode: 'invalid' } ).heightMode, 'auto' );
} );
