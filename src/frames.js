/** Frame data is deliberately independent from the published design document. */
export const MAX_FRAMES = 16;
export const MIN_CANVAS_ZOOM = 1;
export const sources = [
	'style-book',
	'block',
	'composition',
	'pattern',
	'template',
	'part',
	'post',
	'url',
];
const number = ( value, fallback, min, max ) =>
	value !== '' &&
	value !== null &&
	value !== undefined &&
	Number.isFinite( Number( value ) )
		? Math.round( Math.min( max, Math.max( min, Number( value ) ) ) )
		: fallback;
export function makeFrame( id, patch = {} ) {
	return normalizeFrame( {
		id,
		name: 'Style book',
		source: 'style-book',
		renderer: 'editor',
		width: 768,
		height: 600,
		x: 32,
		y: 32,
		...patch,
	} );
}
export function normalizeFrame( frame ) {
	return {
		id: String( frame.id ),
		name: String( frame.name || 'Preview' ).slice( 0, 100 ),
		source: sources.includes( frame.source ) ? frame.source : 'style-book',
		renderer:
			frame.renderer === 'frontend' || frame.source === 'url'
				? 'frontend'
				: 'editor',
		heightMode: frame.heightMode === 'fixed' ? 'fixed' : 'auto',
		width: number( frame.width, 768, 240, 1920 ),
		height: number( frame.height, 600, 120, 2400 ),
		x: number( frame.x, 32, 0, 30000 ),
		y: number( frame.y, 32, 0, 30000 ),
		block: String( frame.block || 'core/heading' ),
		record: String( frame.record || '' ),
		post: String( frame.post || '' ),
		url: String( frame.url || '' ),
		markup: String( frame.markup || '' ),
	};
}
export function initialCanvas() {
	return {
		version: 1,
		mode: 'canvas',
		zoom: 35,
		active: 'homepage',
		frames: [
			makeFrame( 'homepage', {
				name: 'Homepage – Desktop',
				source: 'url',
				renderer: 'frontend',
				width: 1280,
				height: 900,
				x: 32,
				y: 32,
				heightMode: 'fixed',
			} ),
			makeFrame( 'homepage-tablet', {
				name: 'Homepage – Tablet',
				source: 'url',
				renderer: 'frontend',
				width: 768,
				height: 1024,
				x: 1376,
				y: 32,
				heightMode: 'fixed',
			} ),
			makeFrame( 'homepage-mobile', {
				name: 'Homepage – Mobile',
				source: 'url',
				renderer: 'frontend',
				width: 390,
				height: 844,
				x: 2208,
				y: 32,
				heightMode: 'fixed',
			} ),
			makeFrame( 'style-guide-editor', {
				name: 'Style guide – Editor',
				source: 'style-book',
				renderer: 'editor',
				width: 960,
				height: 1500,
				x: 32,
				y: 1152,
				heightMode: 'fixed',
			} ),
			makeFrame( 'style-guide-frontend', {
				name: 'Style guide – Front end',
				source: 'style-book',
				renderer: 'frontend',
				width: 960,
				height: 1500,
				x: 1056,
				y: 1152,
				heightMode: 'fixed',
			} ),
		],
	};
}
export function normalizeCanvas( value ) {
	if ( ! value || value.version !== 1 || ! Array.isArray( value.frames ) ) {
		return initialCanvas();
	}
	const seen = new Set();
	const frames = value.frames
		.filter(
			( frame ) =>
				frame &&
				typeof frame.id === 'string' &&
				/^[a-zA-Z0-9_-]{1,64}$/.test( frame.id ) &&
				! seen.has( frame.id ) &&
				seen.add( frame.id )
		)
		.slice( 0, MAX_FRAMES )
		.map( normalizeFrame );
	return {
		version: 1,
		mode: value.mode === 'canvas' ? 'canvas' : 'focus',
		zoom: number( value.zoom, 50, MIN_CANVAS_ZOOM, 100 ),
		active: frames.some( ( frame ) => frame.id === value.active )
			? value.active
			: frames[ 0 ]?.id || '',
		frames,
	};
}
export function changeCanvas( canvas, action ) {
	const frames = canvas.frames;
	switch ( action.type ) {
		case 'add':
			return frames.length >= MAX_FRAMES
				? canvas
				: normalizeCanvas( {
						...canvas,
						active: action.frame.id,
						frames: [ ...frames, action.frame ],
					} );
		case 'update':
			return normalizeCanvas( {
				...canvas,
				frames: frames.map( ( frame ) =>
					frame.id === action.id
						? { ...frame, ...action.patch, id: frame.id }
						: frame
				),
			} );
		case 'remove':
			return normalizeCanvas( {
				...canvas,
				frames: frames.filter( ( frame ) => frame.id !== action.id ),
			} );
		case 'select':
			return normalizeCanvas( { ...canvas, active: action.id } );
		case 'mode':
			return normalizeCanvas( { ...canvas, mode: action.mode } );
		case 'zoom':
			return normalizeCanvas( { ...canvas, zoom: action.zoom } );
		default:
			return canvas;
	}
}
export function nextPosition( frames, active ) {
	const previous = frames.find( ( frame ) => frame.id === active );
	if ( ! previous ) {
		return { x: 32, y: 32 };
	}
	return previous.x + previous.width + 48 <= 28000
		? { x: previous.x + previous.width + 48, y: previous.y }
		: { x: 32, y: Math.min( 30000, previous.y + previous.height + 80 ) };
}

/**
 * Fit real preview dimensions into the visible board without changing the viewport.
 * @param {Array}  frames Preview frames.
 * @param {number} width  Available width.
 * @param {number} height Available height.
 */
export function fitFrames( frames, width, height ) {
	if ( ! frames.length ) {
		return 100;
	}
	const left = Math.min( ...frames.map( ( frame ) => frame.x ) );
	const top = Math.min( ...frames.map( ( frame ) => frame.y ) );
	const right = Math.max(
		...frames.map( ( frame ) => frame.x + frame.width )
	);
	const bottom = Math.max(
		...frames.map( ( frame ) => frame.y + frame.height )
	);
	// A single frame is centred by the caller. A collection includes the board origin.
	const w = right - ( frames.length === 1 ? left : 0 ) + 48;
	const h = bottom - ( frames.length === 1 ? top : 0 ) + 110;
	return Math.max(
		MIN_CANVAS_ZOOM,
		Math.min( 100, Math.floor( 100 * Math.min( width / w, height / h ) ) )
	);
}

/**
 * Editor content is measured at its real viewport width, before canvas zoom.
 * @param {Object} frame       Preview frame.
 * @param {Object} measurement Measured content dimensions.
 */
export function frameHeight( frame, measurement ) {
	if (
		frame.renderer !== 'editor' ||
		frame.heightMode === 'fixed' ||
		measurement?.width !== frame.width ||
		! Number.isFinite( measurement.height ) ||
		measurement.height <= 0
	) {
		return frame.height;
	}
	return Math.max( 120, Math.min( 2400, Math.ceil( measurement.height ) ) );
}
