import { createReduxStore, register } from '@wordpress/data';
import { canvasSelection, normalizeSelection } from './selection';

export const selectionStore = createReduxStore( 'pigment/selection', {
	reducer( state = { draftId: null, selection: canvasSelection }, action ) {
		if ( action.type !== 'SELECT' ) {
			return state;
		}
		return {
			draftId: action.draftId,
			selection: normalizeSelection( action.selection ),
		};
	},
	actions: {
		selectItem: ( draftId, selection ) => ( {
			type: 'SELECT',
			draftId,
			selection,
		} ),
	},
	selectors: {
		getSelection: ( state, draftId ) =>
			state.draftId === draftId ? state.selection : canvasSelection,
	},
} );
register( selectionStore );
