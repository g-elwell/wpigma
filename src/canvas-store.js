import apiFetch from '@wordpress/api-fetch';
import { createReduxStore, register } from '@wordpress/data';
import { initialCanvas, normalizeCanvas, changeCanvas } from './frames';

// Serialize writes for each draft, including writes queued when switching drafts.
const writes = new Map();
const revisions = new Map();
const generations = new Map();
const generation = ( id ) => generations.get( id ) || 0;
const route = ( id ) => `/pigment/v1/canvas/${ id }`;
const readSnapshot = ( id ) =>
	apiFetch( { path: route( id ) + '?snapshot=1' } );
const loadSnapshot = async ( id ) => {
	const expected = generation( id );
	const result = await readSnapshot( id );
	if ( expected !== generation( id ) ) {
		throw new Error( 'Canvas changed while loading.' );
	}
	revisions.set( id, result.revision );
	return normalizeCanvas( result.canvas );
};
const persist = ( id, value, dispatch, copy = false ) => {
	const previous = writes.get( id ) || Promise.resolve();
	const pending = previous
		.catch( () => {} )
		.then( async () => {
			try {
				if ( copy ) {
					const target = await readSnapshot( id );
					if ( target.stored ) {
						throw Object.assign(
							new Error(
								'The new draft already has a saved canvas.'
							),
							{ code: 'pigment_canvas_conflict' }
						);
					}
					revisions.set( id, target.revision );
				}
				if ( ! revisions.has( id ) ) {
					return;
				}
				const result = await apiFetch( {
					path: route( id ),
					method: 'POST',
					data: {
						canvas: value,
						expectedRevision: revisions.get( id ),
					},
				} );
				revisions.set( id, result.revision );
				dispatch.saved( id, value );
			} catch ( error ) {
				if (
					error.code === 'pigment_canvas_conflict' ||
					! revisions.has( id )
				) {
					revisions.delete( id );
					dispatch.failed( id, error.message, true );
				} else {
					dispatch.failed( id, error.message );
				}
			}
		} );
	writes.set( id, pending );
	pending.finally( () => {
		if ( writes.get( id ) === pending ) {
			writes.delete( id );
		}
	} );
	return pending;
};
export const canvasStore = createReduxStore( 'pigment/canvas', {
	reducer( state = {}, action ) {
		const entry = state[ action.id ] || {};
		switch ( action.type ) {
			case 'LOADED':
				return entry.value
					? state
					: {
							...state,
							[ action.id ]: {
								value: action.value,
								status: 'saved',
							},
						};
			case 'LOAD_FAILED':
				return entry.value
					? state
					: {
							...state,
							[ action.id ]: {
								value: initialCanvas(),
								status: 'load-error',
								error: action.error,
							},
						};
			case 'RECOVERED':
				return {
					...state,
					[ action.id ]: {
						value: action.value,
						status: 'saved',
						error: '',
					},
				};
			case 'LOCAL_CHANGED':
				return {
					...state,
					[ action.id ]: { ...entry, value: action.value },
				};
			case 'CHANGED':
				return {
					...state,
					[ action.id ]: { value: action.value, status: 'saving' },
				};
			case 'SAVED':
				return entry.value !== action.value
					? state
					: {
							...state,
							[ action.id ]: {
								...entry,
								status: 'saved',
								error: '',
							},
						};
			case 'FAILED':
				return {
					...state,
					[ action.id ]: {
						...entry,
						status: action.reload ? 'load-error' : 'error',
						error: action.error,
					},
				};
			default:
				return state;
		}
	},
	selectors: {
		getCanvas: ( state, id ) => state[ id ]?.value,
		getStatus: ( state, id ) => state[ id ]?.status,
		getError: ( state, id ) => state[ id ]?.error,
		hasPending: ( state ) =>
			Object.values( state ).some( ( entry ) =>
				[ 'saving', 'error', 'load-error' ].includes( entry.status )
			),
	},
	actions: {
		loaded: ( id, value ) => ( { type: 'LOADED', id, value } ),
		loadFailed: ( id, error ) => ( { type: 'LOAD_FAILED', id, error } ),
		recovered: ( id, value ) => ( { type: 'RECOVERED', id, value } ),
		localChanged: ( id, value ) => ( { type: 'LOCAL_CHANGED', id, value } ),
		changed: ( id, value ) => ( { type: 'CHANGED', id, value } ),
		saved: ( id, value ) => ( { type: 'SAVED', id, value } ),
		failed: ( id, error, reload = false ) => ( {
			type: 'FAILED',
			id,
			error,
			reload,
		} ),
		change:
			( id, action ) =>
			( { select, dispatch } ) => {
				const value = changeCanvas(
					select.getCanvas( id ) || initialCanvas(),
					action
				);
				if ( select.getStatus( id ) === 'load-error' ) {
					dispatch.localChanged( id, value );
					return;
				}
				dispatch.changed( id, value );
				return persist( id, value, dispatch );
			},
		copy:
			( from, to ) =>
			( { select, dispatch } ) => {
				const value = select.getCanvas( from ) || initialCanvas();
				generations.set( to, generation( to ) + 1 );
				revisions.delete( to );
				dispatch.changed( to, value );
				return persist( to, value, dispatch, true );
			},
		retry:
			( id ) =>
			async ( { select, dispatch } ) => {
				if ( select.getStatus( id ) === 'load-error' ) {
					try {
						await writes.get( id );
						dispatch.recovered( id, await loadSnapshot( id ) );
					} catch {
						/* Preserve the latest temporary edits if the read still fails. */
					}
					return;
				}
				const value = select.getCanvas( id );
				if ( value ) {
					dispatch.changed( id, value );
					return persist( id, value, dispatch );
				}
				try {
					dispatch.loaded( id, {
						...( await loadSnapshot( id ) ),
						mode: 'focus',
					} );
				} catch ( error ) {
					dispatch.loadFailed( id, error.message );
				}
			},
	},
	resolvers: {
		getCanvas:
			( id ) =>
			async ( { select, dispatch } ) => {
				try {
					if ( select.getStatus( id ) || writes.has( id ) ) {
						return;
					}
					dispatch.loaded( id, {
						...( await loadSnapshot( id ) ),
						mode: 'focus',
					} );
				} catch ( error ) {
					dispatch.loadFailed( id, error.message );
				}
			},
	},
} );
register( canvasStore );
