import { createRoot, useEffect, useRef, useState } from '@wordpress/element';
import {
	Button,
	Notice,
	Spinner,
	SelectControl,
	TextControl,
	TextareaControl,
	Modal,
	Popover,
	Dropdown,
} from '@wordpress/components';
import { useSelect, useDispatch, select, dispatch } from '@wordpress/data';
import { store as blocksStore, getBlockType } from '@wordpress/blocks';
import { registerCoreBlocks } from '@wordpress/block-library';
import domReady from '@wordpress/dom-ready';
import { __ } from '@wordpress/i18n';
import { store } from './store';
import { registerEditorAbilities } from './editor-abilities';
import { dirty, parseDocument, stableJSON, readPath } from './document';
import Inspector from './inspector';
import Canvas, { FrameNavigator, FrameInspector } from './canvas';
import { canvasStore } from './canvas-store';
import { selectionStore } from './selection-store';
import { inspectorContext, selectionKey } from './selection';
import {
	Brand,
	DraftStatus,
	DesignSystemNavigation,
	InspectorHeading,
	SidebarToggles,
	MobileTabs,
	WorkspaceLayout,
} from './ui';
import './ui/foundations.css';
import './index.css';
import './shell.css';
import './ui/studio.css';

const elements = [
	'button',
	'link',
	'heading',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'caption',
	'cite',
];
const fallbackStates = [
	':hover',
	':focus',
	':focus-visible',
	':active',
	':visited',
	':link',
	':any-link',
];
function download( text, filename ) {
	const url = URL.createObjectURL(
		new Blob( [ text ], { type: 'application/json' } )
	);
	const a = document.createElement( 'a' );
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout( () => URL.revokeObjectURL( url ), 1000 );
}
function JSONModal( { document, version, onApply, onClose } ) {
	const [ text, setText ] = useState( JSON.stringify( document, null, 2 ) );
	const [ error, setError ] = useState( '' );
	return (
		<Modal
			title={ __( 'Design document', 'wpigma' ) }
			onRequestClose={ onClose }
			className="wpigma-code-modal"
		>
			<p>
				{ __(
					'Native Global Styles overrides. Theme file metadata is not editable here.',
					'wpigma'
				) }
			</p>
			<TextareaControl
				label="JSON"
				value={ text }
				onChange={ setText }
				rows={ 22 }
			/>
			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ error }
				</Notice>
			) }
			<Button
				variant="primary"
				onClick={ () => {
					try {
						onApply( parseDocument( text, version ) );
						onClose();
					} catch ( e ) {
						setError( e.message );
					}
				} }
			>
				{ __( 'Apply document', 'wpigma' ) }
			</Button>
		</Modal>
	);
}
function ScopeOptions( {
	mode,
	target,
	setTarget,
	blockTypes,
	document,
	base,
	schema,
} ) {
	const block = target.includes( 'blocks' )
		? target[ target.indexOf( 'blocks' ) + 1 ]
		: '';
	const element = target.includes( 'elements' )
		? target[ target.indexOf( 'elements' ) + 1 ]
		: '';
	const variation = target.includes( 'variations' )
		? target[ target.indexOf( 'variations' ) + 1 ]
		: '';
	const state = target.find( ( item ) => item.startsWith( ':' ) ) || '';
	const breakpoint =
		target.find( ( item ) => schema?.breakpoints?.includes( item ) ) || '';
	const [ customVariation, setCustomVariation ] = useState( '' );
	const selectTarget = ( b, e, s, v, bp = '' ) => {
		setTarget( [
			...( b ? [ 'blocks', b ] : [] ),
			...( v ? [ 'variations', v ] : [] ),
			...( b && bp ? [ bp ] : [] ),
			...( e ? [ 'elements', e ] : [] ),
			...( ! b && bp ? [ bp ] : [] ),
			...( s ? [ s ] : [] ),
		] );
	};
	const knownElements = [
		...new Set( [
			...( schema?.elements || elements ),
			...Object.keys(
				readPath( document, [ 'styles', 'elements' ] ) || {}
			),
			...Object.keys( readPath( base, [ 'styles', 'elements' ] ) || {} ),
		] ),
	];
	const states = element
		? schema?.elementStates?.[ element ] ||
			( ! schema ? fallbackStates : [] )
		: schema?.blockStates?.[ block ] || [];
	const variations = [
		...new Set( [
			...(
				blockTypes.find( ( item ) => item.name === block )?.styles || []
			).map( ( item ) => item.name ),
			...Object.keys(
				readPath( base, [ 'styles', 'blocks', block, 'variations' ] ) ||
					{}
			),
			...Object.keys(
				readPath( document, [
					'styles',
					'blocks',
					block,
					'variations',
				] ) || {}
			),
			...( variation ? [ variation ] : [] ),
		] ),
	];

	return (
		<div className="wpigma-scope-options">
			{ mode === 'styles' && (
				<>
					{ block && (
						<>
							<SelectControl
								label={ __(
									'Block style variation',
									'wpigma'
								) }
								value={ variation }
								options={ [
									{
										label: __( 'Default', 'wpigma' ),
										value: '',
									},
									...variations.map( ( item ) => ( {
										label: item,
										value: item,
									} ) ),
								] }
								onChange={ ( next ) =>
									selectTarget( block, '', '', next )
								}
							/>
							<TextControl
								label={ __( 'Other variation slug', 'wpigma' ) }
								value={ customVariation }
								onChange={ setCustomVariation }
							/>
							<Button
								variant="tertiary"
								disabled={
									! /^[a-z0-9-]+$/.test( customVariation )
								}
								onClick={ () =>
									selectTarget(
										block,
										'',
										'',
										customVariation
									)
								}
							>
								{ __( 'Select variation', 'wpigma' ) }
							</Button>
						</>
					) }
					<SelectControl
						label={ __( 'Element', 'wpigma' ) }
						value={ element }
						options={ [
							{ label: __( 'Default', 'wpigma' ), value: '' },
							...knownElements.map( ( item ) => ( {
								label: item,
								value: item,
							} ) ),
						] }
						onChange={ ( next ) =>
							selectTarget( block, next, '', variation )
						}
					/>
					{ ( block || element ) &&
						schema?.breakpoints?.length > 0 && (
							<SelectControl
								label={ __( 'Responsive style', 'wpigma' ) }
								value={ breakpoint }
								options={ [
									{ label: 'All viewports', value: '' },
									...schema.breakpoints.map( ( item ) => ( {
										label: item,
										value: item,
									} ) ),
								] }
								onChange={ ( next ) =>
									selectTarget(
										block,
										element,
										'',
										variation,
										next
									)
								}
							/>
						) }
					{ states.length > 0 && ( block || ! breakpoint ) && (
						<SelectControl
							label={ __( 'Interaction state', 'wpigma' ) }
							value={ state }
							options={ [
								{ label: __( 'Default', 'wpigma' ), value: '' },
								...states.map( ( item ) => ( {
									label: item,
									value: item,
								} ) ),
							] }
							onChange={ ( next ) =>
								selectTarget(
									block,
									element,
									next,
									variation,
									breakpoint
								)
							}
						/>
					) }
				</>
			) }
		</div>
	);
}

function ContextInspector( {
	selection,
	editor,
	bootstrap,
	resolved,
	blocks,
	actions,
	busy,
	requestFrame,
	clearSelection,
	selectFrame,
} ) {
	const [ blockTab, setBlockTab ] = useState( 'styles' );
	const context = inspectorContext( selection, blockTab );
	const [ styleTarget, setStyleTarget ] = useState(
		() => inspectorContext( selection ).target
	);
	const mode = context.mode;
	const target = mode === 'styles' ? styleTarget : context.target;
	if ( mode === 'canvas' ) {
		return (
			<>
				<InspectorHeading title={ __( 'Canvas', 'wpigma' ) } />
				<p className="wpigma-inspector-empty">
					{ __(
						'Select a frame or a block to inspect it, or choose a design system item to edit site-wide styles.',
						'wpigma'
					) }
				</p>
			</>
		);
	}
	if ( mode === 'frame' ) {
		return (
			<>
				<InspectorHeading
					title={ __( 'Frame', 'wpigma' ) }
					description={ __( 'Preview only', 'wpigma' ) }
				/>
				<FrameInspector
					editor={ editor }
					frameId={ selection.frameId }
					onRequest={ requestFrame }
					onClear={ clearSelection }
					onSelect={ selectFrame }
				/>
			</>
		);
	}
	const blockTitle =
		blocks.find( ( item ) => item.name === selection.blockName )?.title ||
		selection.blockName ||
		selection.element;
	const titles = {
		tokens: __( 'Design tokens', 'wpigma' ),
		'global-styles': __( 'Global styles', 'wpigma' ),
		'global-settings': __( 'Global settings', 'wpigma' ),
	};
	return (
		<>
			<InspectorHeading
				title={
					selection.type === 'block'
						? blockTitle
						: titles[ selection.type ]
				}
				description={
					selection.type === 'block'
						? __(
								'Applies to matching blocks or elements site-wide',
								'wpigma'
							)
						: __( 'Active theme', 'wpigma' )
				}
			/>
			{ context.tabs.length > 0 && (
				<div className="wpigma-sidebar-tabs">
					{ [
						[ 'styles', __( 'Design', 'wpigma' ) ],
						[ 'settings', __( 'Settings', 'wpigma' ) ],
					].map( ( [ value, label ] ) => (
						<Button
							key={ value }
							aria-pressed={ blockTab === value }
							className={ blockTab === value ? 'is-active' : '' }
							onClick={ () => setBlockTab( value ) }
						>
							{ label }
						</Button>
					) ) }
				</div>
			) }
			<fieldset disabled={ busy }>
				{ mode === 'styles' && (
					<details className="wpigma-inspector-scope">
						<summary>{ __( 'Style scope', 'wpigma' ) }</summary>
						<ScopeOptions
							mode={ mode }
							target={ target }
							setTarget={ setStyleTarget }
							blockTypes={ blocks }
							document={ editor.document }
							base={ bootstrap.base }
							schema={ bootstrap.schema }
						/>
					</details>
				) }
				<Inspector
					key={ mode + ':' + target.join( '/' ) }
					mode={ mode }
					target={ target }
					document={ editor.document }
					base={ bootstrap.base }
					effective={ resolved?.config || bootstrap.base }
					onChange={ actions.edit }
					schema={ bootstrap.schema }
				/>
			</fieldset>
		</>
	);
}
const panelLimits = { left: [ 180, 420 ], right: [ 270, 480 ] };
function clampPanelWidth( side, value ) {
	const [ min, max ] = panelLimits[ side ];
	return Math.min( max, Math.max( min, Math.round( value ) ) );
}
function readPanelWidths() {
	const defaults = { left: 240, right: 320 };
	try {
		const saved = JSON.parse(
			window.localStorage.getItem( 'wpigma-panel-widths-v1' ) || '{}'
		);
		return Object.fromEntries(
			Object.entries( defaults ).map( ( [ side, fallback ] ) => [
				side,
				Number.isFinite( saved?.[ side ] )
					? clampPanelWidth( side, saved[ side ] )
					: fallback,
			] )
		);
	} catch {
		return defaults;
	}
}
function PanelResizer( { side, width, onResize } ) {
	const drag = useRef( null );
	const [ min, max ] = panelLimits[ side ];
	const label =
		side === 'left'
			? __( 'Resize navigation sidebar', 'wpigma' )
			: __( 'Resize inspector sidebar', 'wpigma' );
	const resize = ( value ) => onResize( clampPanelWidth( side, value ) );
	// A focusable ARIA separator is a keyboard-operable window splitter, not a static divider.
	return (
		// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
		<div
			role="separator"
			aria-orientation="vertical"
			aria-label={ label }
			aria-valuemin={ min }
			aria-valuemax={ max }
			aria-valuenow={ width }
			tabIndex={ 0 }
			className={ 'wpigma-panel-resizer is-' + side }
			onPointerDown={ ( event ) => {
				if ( event.button !== 0 ) {
					return;
				}
				event.preventDefault();
				event.currentTarget.focus();
				event.currentTarget.setPointerCapture( event.pointerId );
				drag.current = { x: event.clientX, width };
			} }
			onPointerMove={ ( event ) => {
				if ( drag.current ) {
					resize(
						drag.current.width +
							( event.clientX - drag.current.x ) *
								( side === 'left' ? 1 : -1 )
					);
				}
			} }
			onPointerUp={ () => {
				drag.current = null;
			} }
			onPointerCancel={ () => {
				drag.current = null;
			} }
			onLostPointerCapture={ () => {
				drag.current = null;
			} }
			onDoubleClick={ () => resize( side === 'left' ? 240 : 320 ) }
			onKeyDown={ ( event ) => {
				if ( event.key === 'ArrowLeft' || event.key === 'ArrowRight' ) {
					event.preventDefault();
					resize(
						width +
							( event.key === 'ArrowRight' ? 16 : -16 ) *
								( side === 'left' ? 1 : -1 )
					);
				} else if ( event.key === 'Home' || event.key === 'End' ) {
					event.preventDefault();
					resize( event.key === 'Home' ? min : max );
				}
			} }
		/>
	);
}
function App() {
	const data = useSelect( ( selectData ) => {
		const s = selectData( store );
		return {
			bootstrap: s.getBootstrap(),
			designs: s.getDesigns(),
			editor: s.getEditor(),
			error: s.getError(),
			busy: s.isBusy(),
			resolved: s.getResolved(),
			registered: selectData( blocksStore ).getBlockTypes(),
		};
	}, [] );
	const actions = useDispatch( store );
	const { copy: copyCanvas } = useDispatch( canvasStore );
	const draftId = data.editor?.id ?? 0;
	const selection = useSelect(
		( selectData ) => selectData( selectionStore ).getSelection( draftId ),
		[ draftId ]
	);
	const { selectItem } = useDispatch( selectionStore );
	const currentCanvas = useSelect(
		( selectData ) =>
			data.editor
				? selectData( canvasStore ).getCanvas( draftId )
				: undefined,
		[ draftId, !! data.editor ]
	);
	useEffect( () => {
		if (
			selection.frameId &&
			currentCanvas &&
			! currentCanvas.frames.some(
				( frame ) => frame.id === selection.frameId
			)
		) {
			selectItem( draftId, { type: 'canvas' } );
		}
	}, [ selection, currentCanvas, draftId, selectItem ] );
	const [ mobilePanel, setMobilePanel ] = useState( 'canvas' );
	const [ frameRequest, setFrameRequest ] = useState( null );
	const [ leftCollapsed, setLeftCollapsed ] = useState( false );
	const [ rightCollapsed, setRightCollapsed ] = useState( false );
	const [ panelWidths, setPanelWidths ] = useState( readPanelWidths );
	useEffect( () => {
		try {
			window.localStorage.setItem(
				'wpigma-panel-widths-v1',
				JSON.stringify( panelWidths )
			);
		} catch {
			/* Preferences are optional in restricted browsers. */
		}
	}, [ panelWidths ] );
	const chooseSelection = ( item ) => {
		selectItem( draftId, item );
		setRightCollapsed( false );
		setMobilePanel( 'inspector' );
	};
	const inspect = ( frameId, blockName, element, blockPath = null ) =>
		chooseSelection( {
			type: 'block',
			frameId,
			blockName,
			element,
			blockPath,
		} );
	const selectFrame = ( frameId ) =>
		chooseSelection( { type: 'frame', frameId } );
	const requestFrame = ( next ) => {
		setFrameRequest( next );
		setMobilePanel( 'canvas' );
	};
	const clearSelection = () => selectItem( draftId, { type: 'canvas' } );
	const [ code, setCode ] = useState( false );
	const [ confirm, setConfirm ] = useState( '' );
	const [ draftConfirmation, setDraftConfirmation ] = useState( null );
	const [ message, setMessage ] = useState( '' );
	const isDirty = dirty( data.editor );
	const canvasPending = useSelect(
		( selectData ) => selectData( canvasStore ).hasPending(),
		[]
	);
	useEffect( () => {
		const before = ( event ) => {
			if ( isDirty || canvasPending ) {
				event.preventDefault();
				event.returnValue = '';
			}
		};
		window.addEventListener( 'beforeunload', before );
		return () => window.removeEventListener( 'beforeunload', before );
	}, [ isDirty, canvasPending ] );
	if ( ! data.bootstrap || ! data.editor ) {
		return (
			<div className="wpigma-loading">
				{ data.error ? (
					<>
						<Notice status="error" isDismissible={ false }>
							{ data.error }
						</Notice>
						<Button
							variant="secondary"
							onClick={ () =>
								actions
									.refresh()
									.catch( ( error ) =>
										actions.setError( error.message )
									)
							}
						>
							Retry
						</Button>
					</>
				) : (
					<Spinner />
				) }
			</div>
		);
	}
	const { editor, bootstrap } = data;
	const blocks = [
		...new Map(
			[
				...bootstrap.blocks.map( ( name ) => ( {
					name,
					title: name,
				} ) ),
				...data.registered,
			].map( ( item ) => [ item.name, item ] )
		).values(),
	].sort( ( a, b ) =>
		( a.title || a.name ).localeCompare( b.title || b.name )
	);
	const switchDesign = ( value ) => {
		const record = data.designs.find(
			( item ) => String( item.id ) === value
		);
		actions.openDesign(
			record || bootstrap.live,
			record ? undefined : 'Untitled draft'
		);
		setMessage( '' );
		setFrameRequest( null );
		selectItem( record?.id || 0, { type: 'canvas' } );
	};
	const requestSwitch = ( value ) => {
		if ( isDirty ) {
			setDraftConfirmation( { action: 'switch', value } );
		} else {
			switchDesign( value );
		}
	};
	const duplicateDesign = () => {
		actions.openDesign(
			{
				document: JSON.stringify( editor.document ),
				revision: editor.baseRevision,
			},
			editor.name + ' copy'
		);
		selectItem( 0, { type: 'canvas' } );
		setFrameRequest( null );
	};
	const confirmationCopy = {
		publish: {
			title: 'Publish styles?',
			description:
				'This replaces the live Global Styles overrides for the active theme. Existing theme files are not changed.',
			action: 'Publish live',
		},
		rebase: {
			title: 'Accept current live baseline?',
			description:
				'This acknowledges the current live design. The draft is not merged; publishing afterwards will replace the current live overrides. Review the differences first.',
			action: 'Accept baseline',
		},
		delete: {
			title: 'Delete draft?',
			description:
				'This moves the selected draft to the trash. The live website is not changed.',
			action: 'Delete draft',
		},
	};
	const onSave = async () => {
		const result = await actions.save();
		if ( result ) {
			if ( ! editor.id ) {
				copyCanvas( 0, result.id );
				selectItem( result.id, selection );
			}
			setMessage(
				__( 'Draft saved. The live website has not changed.', 'wpigma' )
			);
		}
	};
	return (
		<div className="wpigma-app" aria-busy={ data.busy }>
			<header className="wpigma-header">
				<Button
					href={ window.wpigmaAdminUrl || 'themes.php' }
					label={ __( 'Exit Pigment', 'wpigma' ) }
				>
					←
				</Button>
				<Brand themeName={ bootstrap.themeName } />
				<SidebarToggles
					leftCollapsed={ leftCollapsed }
					rightCollapsed={ rightCollapsed }
					onToggleLeft={ () => setLeftCollapsed( ! leftCollapsed ) }
					onToggleRight={ () =>
						setRightCollapsed( ! rightCollapsed )
					}
				/>
				<Dropdown
					className="wpigma-draft-menu"
					popoverProps={ { placement: 'bottom-start' } }
					renderToggle={ ( { isOpen, onToggle } ) => (
						<Button
							className="wpigma-draft-menu-toggle"
							aria-expanded={ isOpen }
							onClick={ onToggle }
						>
							{ editor.name || __( 'Untitled draft', 'wpigma' ) }{ ' ' }
							<span aria-hidden="true">▾</span>
						</Button>
					) }
					renderContent={ ( { onClose } ) => (
						<div className="wpigma-draft-menu-content">
							<SelectControl
								label={ __( 'Switch draft', 'wpigma' ) }
								value={ String( editor.id ) }
								disabled={ data.busy }
								options={ [
									{
										label: __(
											'New draft from published styles',
											'wpigma'
										),
										value: '0',
									},
									...data.designs.map( ( item ) => ( {
										label: item.name,
										value: String( item.id ),
									} ) ),
								] }
								onChange={ ( value ) => {
									requestSwitch( value );
									onClose();
								} }
							/>
							<TextControl
								label={ __( 'Draft name', 'wpigma' ) }
								value={ editor.name }
								disabled={ data.busy }
								onChange={ actions.setName }
							/>
							<div className="wpigma-draft-menu-actions">
								<Button
									disabled={ data.busy }
									onClick={ () => {
										requestSwitch( '0' );
										onClose();
									} }
								>
									{ __(
										'New from published styles',
										'wpigma'
									) }
								</Button>
								<Button
									disabled={ data.busy }
									onClick={ () => {
										if ( isDirty ) {
											setDraftConfirmation( {
												action: 'duplicate',
											} );
										} else {
											duplicateDesign();
										}
										onClose();
									} }
								>
									{ __( 'Duplicate draft', 'wpigma' ) }
								</Button>
								<Button
									disabled={ data.busy }
									onClick={ () => {
										onClose();
										setCode( true );
									} }
								>
									{ __( 'Edit design JSON', 'wpigma' ) }
								</Button>
								<Button
									onClick={ () => {
										download(
											JSON.stringify(
												editor.document,
												null,
												2
											),
											'theme-overrides.json'
										);
										onClose();
									} }
								>
									{ __( 'Export design JSON', 'wpigma' ) }
								</Button>
								<Button
									onClick={ () => {
										download(
											JSON.stringify(
												JSON.parse(
													bootstrap.live.document
												),
												null,
												2
											),
											'live-overrides.json'
										);
										onClose();
									} }
								>
									{ __(
										'Export published styles',
										'wpigma'
									) }
								</Button>
								<Button
									disabled={
										data.busy || ! editor.id || isDirty
									}
									onClick={ () => {
										onClose();
										setConfirm( 'rebase' );
									} }
								>
									{ __(
										'Accept published baseline',
										'wpigma'
									) }
								</Button>
								<Button
									isDestructive
									disabled={ data.busy || ! editor.id }
									onClick={ () => {
										onClose();
										setConfirm( 'delete' );
									} }
								>
									{ __( 'Delete draft', 'wpigma' ) }
								</Button>
							</div>
						</div>
					) }
				/>
				<DraftStatus dirty={ isDirty } saved={ !! editor.id } />
				<div className="wpigma-header-actions">
					<Button
						variant="tertiary"
						disabled={ data.busy || ! editor.undo.length }
						onClick={ actions.undo }
					>
						Undo
					</Button>
					<Button
						variant="tertiary"
						disabled={ data.busy || ! editor.redo.length }
						onClick={ actions.redo }
					>
						Redo
					</Button>
					<Button
						variant="secondary"
						disabled={
							data.busy ||
							! editor.name.trim() ||
							( editor.id && ! isDirty )
						}
						onClick={ onSave }
					>
						Save draft
					</Button>
					{ bootstrap.sitePreviewAvailable && (
						<Button
							variant="secondary"
							disabled={ data.busy || ! editor.id || isDirty }
							onClick={ () => {
								const url = new URL(
									bootstrap.sitePreviewStart
								);
								url.searchParams.set(
									'draft',
									String( editor.id )
								);
								window.location.assign( url.href );
							} }
						>
							{ __( 'Preview site', 'wpigma' ) }
						</Button>
					) }
					<Button
						variant="primary"
						disabled={ data.busy || ! editor.id || isDirty }
						onClick={ () => setConfirm( 'publish' ) }
					>
						{ __( 'Publish styles', 'wpigma' ) }
					</Button>
				</div>
			</header>
			{ data.error && (
				<Notice
					status="error"
					onRemove={ () => actions.setError( '' ) }
				>
					{ data.error }
				</Notice>
			) }
			{ message && (
				<Notice status="success" onRemove={ () => setMessage( '' ) }>
					{ message }
				</Notice>
			) }
			<MobileTabs active={ mobilePanel } onChange={ setMobilePanel } />
			<WorkspaceLayout
				leftCollapsed={ leftCollapsed }
				rightCollapsed={ rightCollapsed }
				mobilePanel={ mobilePanel }
				panelWidths={ panelWidths }
				left={
					<>
						<DesignSystemNavigation
							selection={ selection }
							onSelect={ chooseSelection }
						/>
						<FrameNavigator
							key={ editor.id }
							editor={ editor }
							bootstrap={ bootstrap }
							blockTypes={ blocks }
							selection={ selection }
							onRequest={ requestFrame }
							onFrameSelect={ ( id ) => {
								selectFrame( id );
								setFrameRequest( { type: 'reveal', id } );
							} }
							onInspect={ ( id, name, element, path ) => {
								inspect( id, name, element, path );
								setFrameRequest( { type: 'reveal', id } );
							} }
						/>
					</>
				}
				canvas={
					<Canvas
						key={ editor.id }
						editor={ editor }
						bootstrap={ bootstrap }
						resolved={ data.resolved }
						blockTypes={ blocks }
						selection={ selection }
						onInspect={ inspect }
						onFrameSelect={ selectFrame }
						onClear={ clearSelection }
						request={ frameRequest }
						onRequestHandled={ () => setFrameRequest( null ) }
					/>
				}
				inspector={
					<ContextInspector
						key={ selectionKey( selection ) }
						selection={ selection }
						editor={ editor }
						bootstrap={ bootstrap }
						resolved={ data.resolved }
						blocks={ blocks }
						actions={ actions }
						busy={ data.busy }
						requestFrame={ requestFrame }
						clearSelection={ clearSelection }
						selectFrame={ ( id ) => {
							selectFrame( id );
							setFrameRequest( { type: 'reveal', id } );
						} }
					/>
				}
				handles={
					<>
						{ ! leftCollapsed && (
							<PanelResizer
								side="left"
								width={ panelWidths.left }
								onResize={ ( left ) =>
									setPanelWidths( ( current ) => ( {
										...current,
										left,
									} ) )
								}
							/>
						) }
						{ ! rightCollapsed && (
							<PanelResizer
								side="right"
								width={ panelWidths.right }
								onResize={ ( right ) =>
									setPanelWidths( ( current ) => ( {
										...current,
										right,
									} ) )
								}
							/>
						) }
					</>
				}
			/>
			<Popover.Slot />
			{ code && (
				<JSONModal
					document={ editor.document }
					version={ bootstrap.version }
					onApply={ actions.replaceDocument }
					onClose={ () => setCode( false ) }
				/>
			) }
			{ draftConfirmation && (
				<Modal
					title={
						draftConfirmation.action === 'switch'
							? __( 'Discard unsaved changes?', 'wpigma' )
							: __(
									'Duplicate current unsaved changes?',
									'wpigma'
								)
					}
					onRequestClose={ () => setDraftConfirmation( null ) }
				>
					<Button
						variant="secondary"
						onClick={ () => setDraftConfirmation( null ) }
					>
						{ __( 'Cancel', 'wpigma' ) }
					</Button>{ ' ' }
					<Button
						variant="primary"
						onClick={ () => {
							const pending = draftConfirmation;
							setDraftConfirmation( null );
							if ( pending.action === 'switch' ) {
								switchDesign( pending.value );
							} else {
								duplicateDesign();
							}
						} }
					>
						{ __( 'Continue', 'wpigma' ) }
					</Button>
				</Modal>
			) }
			{ confirm && (
				<Modal
					title={ confirmationCopy[ confirm ].title }
					onRequestClose={ () => setConfirm( '' ) }
				>
					<p>{ confirmationCopy[ confirm ].description }</p>
					<Button
						variant="secondary"
						onClick={ () => setConfirm( '' ) }
					>
						Cancel
					</Button>{ ' ' }
					<Button
						variant="primary"
						isDestructive={ confirm === 'delete' }
						onClick={ async () => {
							const action = confirm;
							setConfirm( '' );
							if ( action === 'publish' ) {
								const result = await actions.publish();
								if ( result ) {
									setMessage(
										stableJSON(
											JSON.parse( result.live.document )
										) === stableJSON( editor.document )
											? 'Design published to WordPress Global Styles.'
											: 'Published. WordPress normalised or removed some properties; compare the saved draft and live design.'
									);
								}
							} else if ( action === 'rebase' ) {
								if ( await actions.rebase() ) {
									setMessage(
										'Current live baseline accepted. The draft is unchanged.'
									);
								}
							} else {
								await actions.deleteDesign( editor );
							}
						} }
					>
						{ confirmationCopy[ confirm ].action }
					</Button>
				</Modal>
			) }
		</div>
	);
}

domReady( () => {
	const root = document.getElementById( 'wpigma-root' );
	if ( root ) {
		if ( ! getBlockType( 'core/paragraph' ) ) {
			registerCoreBlocks();
		}
		createRoot( root ).render( <App /> );
		// The core Abilities API is an ES module, not a bundled second registry.
		// eslint-disable-next-line import/no-unresolved -- WordPress supplies this module through its runtime import map.
		import( /* webpackIgnore: true */ '@wordpress/abilities' )
			.then( ( api ) =>
				registerEditorAbilities( api, { select, dispatch }, __ )
			)
			.catch( () => {
				// The editor remains usable on runtimes without the core module.
			} );
	}
} );
