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
 assert.deepEqual( canvas.frames.at( -1 ), frame );
 assert.equal( canvas.zoom, 20 );
 assert.equal( start.frames.length, 5 );
} );
test( 'duplicate content and renderer changes do not affect the original', async () => {
 const { initialCanvas, makeFrame, changeCanvas } = await modulePromise;
 let canvas = { ...initialCanvas(), active: 'style-book', frames: [ makeFrame( 'style-book' ) ] };
 canvas = changeCanvas( canvas, { type: 'add', frame: makeFrame( 'copy', { ...canvas.frames[0], id: 'copy', markup: '<!-- wp:paragraph /-->' } ) } );
 canvas = changeCanvas( canvas, { type: 'update', id: 'copy', patch: { renderer: 'frontend', width: 390 } } );
 assert.equal( canvas.frames[0].renderer, 'editor' );
 assert.equal( canvas.frames[1].width, 390 );
 assert.equal( canvas.frames[1].markup, '<!-- wp:paragraph /-->' );
} );
test( 'empty canvas remains empty and active selection is repaired on deletion', async () => {
 const { initialCanvas, changeCanvas, normalizeCanvas } = await modulePromise;
 const start = initialCanvas();
 const empty = start.frames.reduce( ( current, frame ) => changeCanvas( current, { type: 'remove', id: frame.id } ), start );
 assert.equal( empty.active, '' );
 assert.deepEqual( normalizeCanvas( JSON.parse( JSON.stringify( empty ) ) ).frames, [] );
} );
test( 'unknown types and invalid dimensions are normalised and duplicate IDs dropped', async () => {
 const { normalizeCanvas, makeFrame } = await modulePromise;
 const frame = makeFrame( 'one', { width: 10000, height: -1, x: -20, source: 'bogus', renderer: 'bogus' } );
 assert.equal( frame.width, 1920 ); assert.equal( frame.height, 120 ); assert.equal( frame.x, 0 ); assert.equal( frame.source, 'style-book' );
 const canvas = normalizeCanvas( { version: 1, mode: 'canvas', zoom: 0, active: 'missing', frames: [ frame, frame ] } );
 assert.equal( canvas.frames.length, 1 ); assert.equal( canvas.active, 'one' ); assert.equal( canvas.zoom, 1 );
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
 assert.equal( fitFrames( [ frame ], 1, 1 ), 1 );
} );

test( 'the default board can fit below ten percent on a short viewport', async () => {
	const { fitFrames, initialCanvas, changeCanvas } = await modulePromise;
	const canvas = initialCanvas();
	const zoom = fitFrames( canvas.frames, 852, 200 );
	assert.ok( zoom > 0 && zoom < 10 );
	assert.equal( changeCanvas( canvas, { type: 'zoom', zoom } ).zoom, zoom );
	assert.equal( canvas.zoom, 35 );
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

test( 'a missing canvas defaults to responsive homepages and paired style guides', async () => {
	const { initialCanvas, normalizeCanvas } = await modulePromise;
	const canvas = initialCanvas();
	assert.equal( canvas.active, 'homepage' );
	assert.equal( canvas.mode, 'canvas' );
	assert.equal( canvas.zoom, 35 );
	assert.deepEqual( canvas.frames.map( ( { id, name, source, renderer, width, height, x, y } ) => ( { id, name, source, renderer, width, height, x, y } ) ), [{"id":"homepage","name":"Homepage – Desktop","source":"url","renderer":"frontend","width":1280,"height":900,"x":32,"y":32},{"id":"homepage-tablet","name":"Homepage – Tablet","source":"url","renderer":"frontend","width":768,"height":1024,"x":1376,"y":32},{"id":"homepage-mobile","name":"Homepage – Mobile","source":"url","renderer":"frontend","width":390,"height":844,"x":2208,"y":32},{"id":"style-guide-editor","name":"Style guide – Editor","source":"style-book","renderer":"editor","width":960,"height":1500,"x":32,"y":1152},{"id":"style-guide-frontend","name":"Style guide – Front end","source":"style-book","renderer":"frontend","width":960,"height":1500,"x":1056,"y":1152}] );
	assert.ok( canvas.frames.every( ( frame ) => frame.heightMode === 'fixed' && frame.url === '' ) );
	for ( const [ index, a ] of canvas.frames.entries() ) {
		for ( const b of canvas.frames.slice( index + 1 ) ) {
			assert.ok( a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y );
		}
	}
	assert.deepEqual( normalizeCanvas( {} ), canvas );
	assert.deepEqual( normalizeCanvas( JSON.parse( JSON.stringify( canvas ) ) ), canvas );
} );

test( 'previously saved style-book and empty canvases are not replaced by the homepage', async () => {
	const { makeFrame, normalizeCanvas } = await modulePromise;
	const saved = { version: 1, mode: 'focus', zoom: 50, active: 'style-book', frames: [ makeFrame( 'style-book' ) ] };
	assert.deepEqual( normalizeCanvas( saved ), saved );
	const empty = { ...saved, active: '', frames: [] };
	assert.deepEqual( normalizeCanvas( empty ), empty );
} );
