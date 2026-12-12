const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );

const dataModule = ( source ) => 'data:text/javascript;base64,' + Buffer.from( source ).toString( 'base64' );
const framesUrl = dataModule( readFileSync( join( __dirname, '../src/frames.js' ) ) );
const storeSource = readFileSync( join( __dirname, '../src/canvas-store.js' ), 'utf8' );
let counter = 0;

// Exercise the real Redux reducer, thunks and request queue, without needing WordPress.
// Only the native registry and REST transport are substituted.
async function harness() {
	const { initialCanvas } = await import( framesUrl );
	const records = new Map();
	const requests = [];
	let revision = 0;
	const read = ( id ) => records.get( id ) || { canvas: initialCanvas(), revision: 'empty', stored: false };
	const write = ( id, canvas ) => {
		const record = { canvas: structuredClone( canvas ), revision: String( ++revision ), stored: true };
		records.set( id, record );
		return record;
	};
	const apiFetch = async ( request ) => {
		const id = Number( request.path.match( /canvas\/(\d+)/ )[1] );
		if ( request.method !== 'POST' ) {
			return structuredClone( read( id ) );
		}
		requests.push( { id, ...structuredClone( request.data ) } );
		if ( request.data.expectedRevision !== read( id ).revision ) {
			throw Object.assign( new Error( 'Conflict' ), { code: 'pigment_canvas_conflict' } );
		}
		return write( id, request.data.canvas );
	};
	const key = '__pigmentCanvasHarness' + ++counter;
	globalThis[key] = { apiFetch, createReduxStore: ( name, config ) => config, register: () => {} };
	const source = storeSource
		.replace( "import apiFetch from '@wordpress/api-fetch';", "const { apiFetch, createReduxStore, register } = globalThis[" + JSON.stringify( key ) + "];" )
		.replace( "import { createReduxStore, register } from '@wordpress/data';", '' )
		.replace( "from './frames';", 'from ' + JSON.stringify( framesUrl ) + ';' );
	const { canvasStore: config } = await import( dataModule( source ) );
	delete globalThis[key];
	let state = config.reducer( undefined, {} );
	const select = Object.fromEntries( Object.entries( config.selectors ).map( ( [ name, fn ] ) => [ name, ( ...args ) => fn( state, ...args ) ] ) );
	const dispatch = Object.fromEntries( Object.entries( config.actions ).map( ( [ name, fn ] ) => [ name, ( ...args ) => {
		const action = fn( ...args );
		if ( typeof action === 'function' ) {
			return action( { select, dispatch } );
		}
		state = config.reducer( state, action );
		return action;
	} ] ) );
	const load = ( id ) => config.resolvers.getCanvas( id )( { select, dispatch } );
	return { initialCanvas, requests, read, write, select, dispatch, load };
}

test( 'queued browser writes use the latest acknowledged revision', async () => {
	const h = await harness();
	await h.load( 1 );
	await Promise.all( [
		h.dispatch.change( 1, { type: 'zoom', zoom: 60 } ),
		h.dispatch.change( 1, { type: 'zoom', zoom: 70 } ),
	] );
	assert.deepEqual( h.requests.map( ( request ) => request.expectedRevision ), [ 'empty', '1' ] );
	assert.equal( h.read( 1 ).canvas.zoom, 70 );
	assert.equal( h.select.getStatus( 1 ), 'saved' );
} );

test( 'an agent change blocks queued and subsequent stale browser writes until reload', async () => {
	const h = await harness();
	await h.load( 1 );
	h.write( 1, { ...h.initialCanvas(), zoom: 80 } );
	await Promise.all( [
		h.dispatch.change( 1, { type: 'zoom', zoom: 60 } ),
		h.dispatch.change( 1, { type: 'zoom', zoom: 70 } ),
	] );
	assert.equal( h.read( 1 ).canvas.zoom, 80 );
	assert.equal( h.requests.length, 1 );
	assert.equal( h.select.getStatus( 1 ), 'load-error' );
	await h.dispatch.change( 1, { type: 'zoom', zoom: 90 } );
	assert.equal( h.requests.length, 1 );
	await h.dispatch.retry( 1 );
	assert.equal( h.select.getCanvas( 1 ).zoom, 80 );
	await h.dispatch.change( 1, { type: 'zoom', zoom: 50 } );
	assert.equal( h.read( 1 ).canvas.zoom, 50 );
	assert.equal( h.select.getStatus( 1 ), 'saved' );
} );

test( 'copying an unsaved canvas cannot replace an independently created destination', async () => {
	const h = await harness();
	await h.load( 0 );
	await h.dispatch.change( 0, { type: 'zoom', zoom: 90 } );
	h.write( 2, { ...h.initialCanvas(), zoom: 30 } );
	await h.dispatch.copy( 0, 2 );
	assert.equal( h.read( 2 ).canvas.zoom, 30 );
	assert.equal( h.select.getStatus( 2 ), 'load-error' );
	assert.equal( h.requests.filter( ( request ) => request.id === 2 ).length, 0 );
} );

test( 'opening an existing canvas starts in focus without saving and permits manual canvas mode', async () => {
	const h = await harness();
	h.write( 1, { ...h.initialCanvas(), mode: 'canvas' } );
	await h.load( 1 );
	assert.equal( h.select.getCanvas( 1 ).mode, 'focus' );
	assert.equal( h.requests.length, 0 );
	assert.equal( h.read( 1 ).canvas.mode, 'canvas' );
	await h.dispatch.change( 1, { type: 'mode', mode: 'canvas' } );
	assert.equal( h.select.getCanvas( 1 ).mode, 'canvas' );
} );
