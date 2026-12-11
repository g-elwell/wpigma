import apiFetch from '@wordpress/api-fetch';
import { createReduxStore, register } from '@wordpress/data';
import { editDocument, fromRecord, stableJSON } from './document';

const initial = {
	bootstrap: null,
	designs: [],
	editor: null,
	error: '',
	busy: false,
	resolved: null,
};
const route = '/wpigma/v1';
const actions = {
	receiveBootstrap: ( bootstrap ) => ( { type: 'BOOTSTRAP', bootstrap } ),
	receiveDesigns: ( designs ) => ( { type: 'DESIGNS', designs } ),
	openDesign: ( record, name ) => ( {
		type: 'OPEN',
		editor: fromRecord( record, name ),
	} ),
	setName: ( name ) => ( { type: 'NAME', name } ),
	edit: ( path, value ) => ( { type: 'EDIT', path, value } ),
	replaceDocument: ( document ) => ( { type: 'REPLACE', document } ),
	undo: () => ( { type: 'UNDO' } ),
	redo: () => ( { type: 'REDO' } ),
	setError: ( error ) => ( { type: 'ERROR', error } ),
	setBusy: ( busy ) => ( { type: 'BUSY', busy } ),
	receiveSaved: ( record, submitted ) => ( { type: 'SAVED', record, submitted } ),
	receiveResolved: ( key, value ) => ( { type: 'RESOLVED', key, value } ),

	refresh:
		() =>
		async ( { dispatch } ) => {
			const [ bootstrap, designs ] = await Promise.all( [
				apiFetch( { path: route + '/bootstrap' } ),
				apiFetch( { path: route + '/designs' } ),
			] );
			dispatch.receiveBootstrap( bootstrap );
			dispatch.receiveDesigns( designs );
		},
	save:
		() =>
		async ( { select, dispatch } ) => {
			if ( select.isBusy() ) {
				return;
			}
			const editor = select.getEditor();
			dispatch.setBusy( true );
			dispatch.setError( '' );
			try {
				const record = await apiFetch( {
					path:
						route +
						'/designs' +
						( editor.id ? '/' + editor.id : '' ),
					method: 'POST',
					data: {
						name: editor.name,
						status: editor.status,
						document: JSON.stringify( editor.document ),
						revision: editor.revision,
						baseRevision: editor.baseRevision,
					},
				} );
				dispatch.receiveSaved( record, editor.document );
				if ( record.status === 'live' ) {
					dispatch.receiveBootstrap( { ...select.getBootstrap(), live: record } );
				}
				return record;
			} catch ( error ) {
				dispatch.setError( error.message );
			} finally {
				dispatch.setBusy( false );
			}
		},
	publish:
		() =>
		async ( { select, dispatch } ) => {
			const editor = select.getEditor();
			if ( ! editor.id || editor.status === 'live' || select.isBusy() ) {
				return;
			}
			dispatch.setBusy( true );
			dispatch.setError( '' );
			try {
				const result = await apiFetch( {
					path: route + '/designs/' + editor.id + '/publish',
					method: 'POST',
					data: { revision: editor.revision, liveRevision: select.getBootstrap().live.revision },
				} );
				dispatch.receiveSaved( result.design, editor.document );
				dispatch.receiveDesigns( result.designs );
				dispatch.receiveBootstrap( {
					...select.getBootstrap(),
					live: result.live,
				} );
				return result;
			} catch ( error ) {
				dispatch.setError( error.message );
			} finally {
				dispatch.setBusy( false );
			}
		},
	rebase:
		() =>
		async ( { select, dispatch } ) => {
			const editor = select.getEditor();
			if ( ! editor.id || select.isBusy() ) {
				return;
			}
			dispatch.setBusy( true );
			dispatch.setError( '' );
			try {
				const bootstrap = await apiFetch( {
					path: route + '/bootstrap',
				} );
				const result = await apiFetch( {
					path: route + '/designs/' + editor.id + '/rebase',
					method: 'POST',
					data: {
						revision: editor.revision,
						liveRevision: bootstrap.live.revision,
					},
				} );
				dispatch.receiveSaved( result.design );
				dispatch.receiveBootstrap( {
					...bootstrap,
					live: result.live,
				} );
				return result;
			} catch ( error ) {
				dispatch.setError( error.message );
			} finally {
				dispatch.setBusy( false );
			}
		},
	deleteDesign:
		( record ) =>
		async ( { select, dispatch } ) => {
			if ( select.isBusy() ) {
				return;
			}
			dispatch.setBusy( true );
			try {
				await apiFetch( {
					path: route + '/designs/' + record.id,
					method: 'DELETE',
					data: { revision: record.revision },
				} );
				dispatch.receiveDesigns(
					select
						.getDesigns()
						.filter( ( item ) => item.id !== record.id )
				);
				dispatch.openDesign(
					select.getBootstrap().live
				);
			} catch ( error ) {
				dispatch.setError( error.message );
			} finally {
				dispatch.setBusy( false );
			}
		},
	resolve:
		( document, key, signal ) =>
		async ( { dispatch } ) => {
			try {
				const value = await apiFetch( {
					path: route + '/resolve',
					method: 'POST',
					data: { document: JSON.stringify( document ) },
					signal,
				} );
				if ( ! signal.aborted ) {
					dispatch.receiveResolved( key, value );
				}
			} catch ( error ) {
				if ( ! signal.aborted ) {
					dispatch.setError( error.message );
				}
			}
		},
	preview: ( document, request, signal ) => async () => {
		try {
			return await apiFetch( {
				path: route + '/preview',
				method: 'POST',
				data: { document: JSON.stringify( document ), ...request },
				signal,
			} );
		} catch ( error ) {
			if ( ! signal.aborted ) {
				throw error;
			}
		}
	},
};
function change( state, document ) {
	if ( stableJSON( document ) === stableJSON( state.editor.document ) ) {
		return state;
	}
	return {
		...state,
		editor: {
			...state.editor,
			document,
			undo: [ ...state.editor.undo, state.editor.document ].slice( -60 ),
			redo: [],
		},
	};
}
export const store = createReduxStore( 'wpigma/design', {
	reducer( state = initial, action ) {
		switch ( action.type ) {
			case 'BOOTSTRAP':
				return {
					...state,
					bootstrap: action.bootstrap,
					editor:
						state.editor ||
						fromRecord( action.bootstrap.live ),
				};
			case 'DESIGNS':
				return { ...state, designs: action.designs };
			case 'OPEN':
				return {
					...state,
					editor: action.editor,
					resolved: null,
					error: '',
				};
			case 'NAME':
				return {
					...state,
					editor: { ...state.editor, name: action.name },
				};
			case 'EDIT':
				return change(
					state,
					editDocument(
						state.editor.document,
						action.path,
						action.value
					)
				);
			case 'REPLACE':
				return change( state, action.document );
			case 'UNDO': {
				const { undo, redo, document } = state.editor;
				return undo.length
					? {
							...state,
							editor: {
								...state.editor,
								document: undo[ undo.length - 1 ],
								undo: undo.slice( 0, -1 ),
								redo: [ ...redo, document ],
							},
						}
					: state;
			}
			case 'REDO': {
				const { undo, redo, document } = state.editor;
				return redo.length
					? {
							...state,
							editor: {
								...state.editor,
								document: redo[ redo.length - 1 ],
								redo: redo.slice( 0, -1 ),
								undo: [ ...undo, document ],
							},
						}
					: state;
			}
			case 'SAVED': {
				const saved = fromRecord( action.record );
				return {
					...state,
					designs: [
						...( saved.status === 'live' ? [] : [ action.record ] ),
						...state.designs.filter(
							( item ) => item.id !== saved.id
						),
					],
					editor: {
						...state.editor,
						id: saved.id,
						status: saved.status,
						document: action.submitted && stableJSON( state.editor.document ) === stableJSON( action.submitted ) ? saved.document : state.editor.document,
						revision: saved.revision,
						baseRevision: saved.baseRevision,
						savedDocument: saved.document,
						savedName: saved.name,
					},
				};
			}
			case 'ERROR':
				return { ...state, error: action.error };
			case 'BUSY':
				return { ...state, busy: action.busy };
			case 'RESOLVED':
				return {
					...state,
					resolved: { key: action.key, ...action.value },
				};
			default:
				return state;
		}
	},
	actions,
	selectors: {
		getBootstrap: ( state ) => state.bootstrap,
		getDesigns: ( state ) => state.designs,
		getEditor: ( state ) => state.editor,
		getError: ( state ) => state.error,
		isBusy: ( state ) => state.busy,
		getResolved: ( state ) => state.resolved,
	},
	resolvers: {
		getBootstrap:
			() =>
			async ( { dispatch } ) => {
				try {
					dispatch.receiveBootstrap(
						await apiFetch( { path: route + '/bootstrap' } )
					);
				} catch ( error ) {
					dispatch.setError( error.message );
				}
			},
		getDesigns:
			() =>
			async ( { dispatch } ) => {
				try {
					dispatch.receiveDesigns(
						await apiFetch( { path: route + '/designs' } )
					);
				} catch ( error ) {
					dispatch.setError( error.message );
				}
			},
	},
} );
register( store );
