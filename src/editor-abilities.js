import { applyLocalStyleChanges, dirty } from './document';

const design = 'pigment/design';
const canvas = 'pigment/canvas';
const selection = 'pigment/selection';
const targets = [
	'canvas',
	'frame',
	'tokens',
	'global-styles',
	'global-settings',
];

/**
 * Adapt the existing stores to browser-only abilities.
 * Context tokens are page-local and invalidate when editor or canvas state changes.
 *
 * @param {Object} registry WordPress data registry interface.
 * @param {string} session  Unique identifier for this browser page.
 * @return {Object} Local context and operations.
 */
export function createEditorAbilityController( registry, session ) {
	let observed = [];
	let version = 0;

	function current() {
		const designStore = registry.select( design );
		const editor = designStore.getEditor();
		if ( ! editor ) {
			throw new Error( 'The design editor is not ready.' );
		}
		const canvasStore = registry.select( canvas );
		const board = canvasStore.getCanvas( editor.id );
		const status = canvasStore.getStatus( editor.id ) || 'loading';
		const selected = registry.select( selection ).getSelection( editor.id );
		const busy = designStore.isBusy();
		const state = [ editor, board, status, selected, busy ];
		if ( state.some( ( value, index ) => value !== observed[ index ] ) ) {
			observed = state;
			version++;
		}
		return {
			editor,
			board,
			status,
			selected,
			busy,
			contextVersion: session + ':' + version,
		};
	}

	function context() {
		const state = current();
		return {
			draftId: state.editor.id,
			designStatus: state.editor.status || 'draft',
			contextVersion: state.contextVersion,
			name: state.editor.name,
			dirty: dirty( state.editor ),
			busy: state.busy,
			document: JSON.stringify( state.editor.document ),
			selection: JSON.parse( JSON.stringify( state.selected ) ),
			canvasStatus: state.status,
			activeFrameId: state.board?.active || '',
			frames: ( state.board?.frames || [] ).map(
				( { id, name, source, renderer, width, height } ) => ( {
					id,
					name,
					source,
					renderer,
					width,
					height,
				} )
			),
		};
	}

	function checked( input ) {
		const state = current();
		if (
			state.busy ||
			state.editor.id !== input.draftId ||
			state.contextVersion !== input.expectedContext
		) {
			throw new Error(
				'Editor context changed. Read it again before editing.'
			);
		}
		return state;
	}

	return {
		context,
		async selectTarget( input ) {
			const state = checked( input );
			if ( ! targets.includes( input.type ) ) {
				throw new Error( 'Unknown editor selection type.' );
			}
			const next = { type: input.type };
			if ( input.type === 'frame' ) {
				if (
					! state.board?.frames.some(
						( frame ) => frame.id === input.frameId
					)
				) {
					throw new Error( 'The requested frame is not loaded.' );
				}
				next.frameId = input.frameId;
			}
			await registry
				.dispatch( selection )
				.selectItem( input.draftId, next );
			return context();
		},
		async editStyles( input ) {
			const state = checked( input );
			if ( state.editor.status === 'live' ) {
				throw new Error(
					'Create or select a draft before applying AI style changes.'
				);
			}
			const next = applyLocalStyleChanges(
				state.editor.document,
				input.changes
			);
			// One reducer action, one undo step; never saves or publishes.
			await registry.dispatch( design ).replaceDocument( next );
			return context();
		},
		async undo( input ) {
			const state = checked( input );
			if ( state.editor.status === 'live' ) {
				throw new Error( 'AI style undo requires a draft.' );
			}
			if ( ! state.editor.undo.length ) {
				throw new Error( 'There is no local change to undo.' );
			}
			await registry.dispatch( design ).undo();
			return context();
		},
	};
}

/**
 * Register only on the Pigment editor page, in the native WordPress registry.
 *
 * @param {Object}   api      Native `@wordpress/abilities` module.
 * @param {Object}   registry WordPress data select/dispatch.
 * @param {Function} __       Translation function.
 */
export function registerEditorAbilities( api, registry, __ ) {
	const category = 'pigment-editor';
	const session =
		Date.now().toString( 36 ) + Math.random().toString( 36 ).slice( 2 );
	const controller = createEditorAbilityController( registry, session );
	const string = { type: 'string' };
	const integer = { type: 'integer', minimum: 0 };
	const boolean = { type: 'boolean' };
	const identity = { draftId: integer, expectedContext: string };
	const output = {
		type: 'object',
		properties: {
			draftId: integer,
			designStatus: { type: 'string', enum: [ 'live', 'draft' ] },
			contextVersion: string,
			name: string,
			dirty: boolean,
			busy: boolean,
			document: string,
			selection: {
				type: 'object',
				properties: {
					type: string,
					frameId: string,
					blockName: string,
					element: string,
					blockPath: {
						type: [ 'array', 'null' ],
						items: integer,
					},
				},
				required: [ 'type' ],
			},
			canvasStatus: string,
			activeFrameId: string,
			frames: {
				type: 'array',
				items: {
					type: 'object',
					properties: {
						id: string,
						name: string,
						source: string,
						renderer: string,
						width: integer,
						height: integer,
					},
				},
			},
		},
		required: [
			'draftId',
			'designStatus',
			'contextVersion',
			'name',
			'dirty',
			'busy',
			'document',
			'selection',
			'canvasStatus',
			'activeFrameId',
			'frames',
		],
	};
	const input = ( properties = {}, required = [] ) => ( {
		type: 'object',
		properties: { ...identity, ...properties },
		required: [ 'draftId', 'expectedContext', ...required ],
		additionalProperties: false,
	} );
	api.registerAbilityCategory( category, {
		label: __( 'Pigment editor', 'pigment' ),
		description: __(
			'Inspect and edit the current browser draft without publishing.',
			'pigment'
		),
	} );
	const common = {
		category,
		output_schema: output,
		permissionCallback: () => !! registry.select( design ).getEditor(),
	};
	api.registerAbility( {
		...common,
		name: 'pigment/get-editor-context',
		label: __( 'Read editor context', 'pigment' ),
		description: __(
			'Read the current browser draft, unsaved native style document, selection and loaded frame summaries. Selection is not the active preview. Use contextVersion as expectedContext for local changes. Does not read or refresh persisted server state.',
			'pigment'
		),
		callback: controller.context,
		meta: { annotations: { readonly: true } },
	} );
	api.registerAbility( {
		...common,
		name: 'pigment/select-editor-target',
		label: __( 'Select editor target', 'pigment' ),
		description: __(
			'Change the current inspector selection to a loaded frame, canvas, tokens, global styles or global settings. Does not change the active preview, pan the canvas or persist data.',
			'pigment'
		),
		input_schema: input(
			{ type: { type: 'string', enum: targets }, frameId: string },
			[ 'type' ]
		),
		callback: controller.selectTarget,
	} );
	api.registerAbility( {
		...common,
		name: 'pigment/edit-local-styles',
		label: __( 'Edit unsaved draft styles', 'pigment' ),
		description: __(
			'Apply explicit settings or styles object-path set/reset operations to the current browser draft as one undoable edit. Read editor context first. Set uses JSON-encoded values. Replace preset arrays as a whole. Does not save or publish.',
			'pigment'
		),
		input_schema: input(
			{
				changes: {
					type: 'array',
					minItems: 1,
					maxItems: 100,
					items: {
						type: 'object',
						properties: {
							operation: {
								type: 'string',
								enum: [ 'set', 'reset' ],
							},
							path: {
								type: 'array',
								minItems: 2,
								maxItems: 16,
								items: string,
							},
							valueJson: { type: 'string', maxLength: 1048576 },
						},
						required: [ 'operation', 'path' ],
						additionalProperties: false,
					},
				},
			},
			[ 'changes' ]
		),
		callback: controller.editStyles,
	} );
	api.registerAbility( {
		...common,
		name: 'pigment/undo-editor-change',
		label: __( 'Undo local style change', 'pigment' ),
		description: __(
			'Undo the most recent unsaved style edit using the existing editor undo history. Read the current context first. Does not save or publish.',
			'pigment'
		),
		input_schema: input(),
		callback: controller.undo,
	} );
}
