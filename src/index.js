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
import { MAX_FRAMES } from './frames';
import { inspectorContext, selectionKey } from './selection';
import { targetName } from './style-targets';
import StyleTargetNavigation from './style-target-navigation';
import {
	DesignHeader,
	PublicationDialog,
	DesignSystemNavigation,
	InspectorHeading,
	InspectorTabs,
	SidebarToggles,
	MobileTabs,
	WorkspaceLayout,
} from './ui';
import '@fontsource-variable/inter';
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
			title={ __( 'Design document', 'pigment' ) }
			onRequestClose={ onClose }
			className="pigment-code-modal"
		>
			<p>
				{ __(
					'Native Global Styles overrides. Theme file metadata is not editable here.',
					'pigment'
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
				{ __( 'Apply document', 'pigment' ) }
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
		<div className="pigment-scope-options">
			{ mode === 'styles' && (
				<>
					{ block && (
						<>
							<SelectControl
								label={ __(
									'Block style variation',
									'pigment'
								) }
								value={ variation }
								options={ [
									{
										label: __( 'Default', 'pigment' ),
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
								label={ __(
									'Other variation slug',
									'pigment'
								) }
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
								{ __( 'Select variation', 'pigment' ) }
							</Button>
						</>
					) }
					<SelectControl
						label={ __( 'Element', 'pigment' ) }
						value={ element }
						options={ [
							{ label: __( 'Default', 'pigment' ), value: '' },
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
								label={ __( 'Responsive style', 'pigment' ) }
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
							label={ __( 'Interaction state', 'pigment' ) }
							value={ state }
							options={ [
								{
									label: __( 'Default', 'pigment' ),
									value: '',
								},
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
	chooseSelection,
	panelExpansion,
	setPanelExpansion,
	styleTarget,
	setStyleTarget,
} ) {
	const [ blockTab, setBlockTab ] = useState( 'styles' );
	const context = inspectorContext( selection, blockTab );
	const mode = context.mode;
	const target = mode === 'styles' ? styleTarget : context.target;
	if ( mode === 'canvas' ) {
		return (
			<>
				<InspectorHeading title={ __( 'Canvas', 'pigment' ) } />
				<p className="pigment-inspector-empty">
					{ __(
						'Select a frame or a block to inspect it, or choose a design system item to edit site-wide styles.',
						'pigment'
					) }
				</p>
			</>
		);
	}
	if ( mode === 'frame' ) {
		return (
			<>
				<InspectorHeading
					title={ __( 'Frame', 'pigment' ) }
					description={ __( 'Preview only', 'pigment' ) }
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
		block: blockTitle,
		'style-target': targetName( selection.target || [], blocks ),
		tokens: __( 'Tokens', 'pigment' ),
		'global-styles': __( 'Global', 'pigment' ),
		'global-settings': __( 'Global', 'pigment' ),
	};
	return (
		<>
			<InspectorHeading
				title={ titles[ selection.type ] }
				description={
					[ 'block', 'style-target' ].includes( selection.type )
						? __(
								'Applies to matching blocks or elements site-wide',
								'pigment'
							)
						: __( 'Active theme', 'pigment' )
				}
			/>
			{ context.tabs.length > 0 && (
				<InspectorTabs
					mode={ mode }
					onChange={ ( next ) => {
						if ( next === mode ) {
							return;
						}
						if (
							[ 'block', 'style-target' ].includes(
								selection.type
							)
						) {
							setBlockTab( next );
						} else {
							chooseSelection( { type: 'global-' + next } );
						}
					} }
				/>
			) }
			<fieldset disabled={ busy }>
				{ mode === 'styles' && (
					<details
						className="pigment-inspector-scope"
						open={ !! panelExpansion[ 'styles:scope' ] }
						onToggle={ ( event ) => {
							const opened = event.currentTarget.open;
							setPanelExpansion( ( current ) => ( {
								...current,
								'styles:scope': opened,
							} ) );
						} }
					>
						<summary>{ __( 'Style scope', 'pigment' ) }</summary>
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
					panelExpansion={ panelExpansion }
					setPanelExpansion={ setPanelExpansion }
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
			window.localStorage.getItem( 'pigment-panel-widths-v1' ) || '{}'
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
			? __( 'Resize navigation sidebar', 'pigment' )
			: __( 'Resize inspector sidebar', 'pigment' );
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
			className={ 'pigment-panel-resizer is-' + side }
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
	const [ scopedTarget, setScopedTarget ] = useState( null );
	const selectedKey = selectionKey( selection );
	const styleTarget =
		scopedTarget?.key === selectedKey
			? scopedTarget.target
			: inspectorContext( selection ).target;
	const setStyleTarget = ( target ) => {
		if ( selection.type === 'style-target' && target.length ) {
			selectItem( draftId, { type: 'style-target', target } );
		} else {
			setScopedTarget( { key: selectedKey, target } );
		}
	};
	useEffect( () => setScopedTarget( null ), [ selectedKey, draftId ] );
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
	const [ panelExpansion, setPanelExpansion ] = useState( {} );
	const [ panelWidths, setPanelWidths ] = useState( readPanelWidths );
	useEffect( () => {
		try {
			window.localStorage.setItem(
				'pigment-panel-widths-v1',
				JSON.stringify( panelWidths )
			);
		} catch {
			/* Preferences are optional in restricted browsers. */
		}
	}, [ panelWidths ] );
	const chooseSelection = ( item, revealInspector = true ) => {
		selectItem( draftId, item );
		if ( revealInspector ) {
			setRightCollapsed( false );
			setMobilePanel( 'inspector' );
		}
	};
	const inspect = (
		frameId,
		blockName,
		element,
		blockPath = null,
		revealInspector = true
	) =>
		chooseSelection(
			{
				type: 'block',
				frameId,
				blockName,
				element,
				blockPath,
			},
			revealInspector
		);
	const selectFrame = ( frameId, revealInspector = true ) =>
		chooseSelection( { type: 'frame', frameId }, revealInspector );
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
			<div className="pigment-loading">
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
		if ( String( editor.id ) === value && value !== '0' ) {
			return;
		}
		const record = [ bootstrap.live, ...data.designs ].find(
			( item ) => String( item.id ) === value
		);
		actions.openDesign(
			record || bootstrap.live,
			record ? undefined : __( 'Untitled design', 'pigment' )
		);
		setMessage( '' );
		setFrameRequest( null );
		selectItem( record?.id || 0, { type: 'canvas' } );
	};
	const requestSwitch = ( value ) => {
		if ( String( editor.id ) === value && value !== '0' ) {
			return;
		}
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
				revision: bootstrap.live.revision,
			},
			editor.name + ' copy'
		);
		selectItem( 0, { type: 'canvas' } );
		setFrameRequest( null );
	};
	const confirmationCopy = {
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
			if (
				stableJSON( JSON.parse( result.document ) ) !==
				stableJSON( editor.document )
			) {
				setMessage(
					__(
						'Saved. WordPress normalised some style properties.',
						'pigment'
					)
				);
			} else {
				setMessage( '' );
			}
		}
	};
	return (
		<div className="pigment-app" aria-busy={ data.busy }>
			<DesignHeader
				themeName={ bootstrap.themeName }
				design={ editor }
				live={ bootstrap.live }
				drafts={ data.designs }
				dirty={ isDirty }
				busy={ data.busy }
				backUrl={ window.pigmentAdminUrl || 'themes.php' }
				sidebars={
					<SidebarToggles
						leftCollapsed={ leftCollapsed }
						rightCollapsed={ rightCollapsed }
						onToggleLeft={ () =>
							setLeftCollapsed( ! leftCollapsed )
						}
						onToggleRight={ () =>
							setRightCollapsed( ! rightCollapsed )
						}
					/>
				}
				onSwitch={ requestSwitch }
				onNew={ () => requestSwitch( '0' ) }
				onRename={ actions.setName }
				onDuplicate={ () => {
					if ( isDirty ) {
						setDraftConfirmation( { action: 'duplicate' } );
					} else {
						duplicateDesign();
					}
				} }
				onDelete={ () => setConfirm( 'delete' ) }
				onPublish={ () => {
					actions.setError( '' );
					setConfirm( 'publish' );
				} }
				onSave={ onSave }
				onPreview={
					editor.status === 'live' || bootstrap.sitePreviewAvailable
						? () => {
								const url = new URL(
									editor.status === 'live'
										? bootstrap.sitePreviewStop ||
												bootstrap.home
										: bootstrap.sitePreviewStart
								);
								if ( editor.status !== 'live' ) {
									url.searchParams.set(
										'draft',
										String( editor.id )
									);
								}
								window.open(
									url.href,
									'_blank',
									'noopener,noreferrer'
								);
							}
						: undefined
				}
				onUndo={ actions.undo }
				onRedo={ actions.redo }
				onEditJSON={ () => setCode( true ) }
				onExport={ () =>
					download(
						JSON.stringify( editor.document, null, 2 ),
						'theme-overrides.json'
					)
				}
				onExportLive={ () =>
					download(
						JSON.stringify(
							JSON.parse( bootstrap.live.document ),
							null,
							2
						),
						'live-overrides.json'
					)
				}
			/>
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
			<MobileTabs
				active={ mobilePanel }
				onChange={ setMobilePanel }
				onAdd={ () => requestFrame( { type: 'add' } ) }
				canAdd={
					!! currentCanvas && currentCanvas.frames.length < MAX_FRAMES
				}
			/>
			<WorkspaceLayout
				leftCollapsed={ leftCollapsed }
				rightCollapsed={ rightCollapsed }
				mobilePanel={ mobilePanel }
				onMobilePanelChange={ setMobilePanel }
				panelWidths={ panelWidths }
				left={
					<>
						<DesignSystemNavigation
							selection={ selection }
							onSelect={ chooseSelection }
						/>
						<StyleTargetNavigation
							blocks={ blocks }
							schema={ bootstrap.schema }
							base={ bootstrap.base }
							document={ editor.document }
							selection={ selection }
							onSelect={ ( item ) =>
								chooseSelection( item, false )
							}
						/>
						<FrameNavigator
							key={ editor.id }
							editor={ editor }
							bootstrap={ bootstrap }
							blockTypes={ blocks }
							selection={ selection }
							onRequest={ requestFrame }
							onFrameSelect={ ( id ) => {
								selectFrame( id, false );
								setFrameRequest( { type: 'reveal', id } );
							} }
							onInspect={ ( id, name, element, path ) => {
								inspect( id, name, element, path, false );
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
						styleTarget={ styleTarget }
						onStyleTarget={ ( target ) =>
							chooseSelection(
								{ type: 'style-target', target },
								false
							)
						}
						onInspect={ ( id, name, element, path ) =>
							inspect( id, name, element, path, false )
						}
						onFrameSelect={ ( id ) => selectFrame( id, false ) }
						onClear={ clearSelection }
						request={ frameRequest }
						onRequestHandled={ () => setFrameRequest( null ) }
					/>
				}
				inspector={
					<ContextInspector
						key={ selectedKey }
						selection={ selection }
						styleTarget={ styleTarget }
						setStyleTarget={ setStyleTarget }
						chooseSelection={ chooseSelection }
						panelExpansion={ panelExpansion }
						setPanelExpansion={ setPanelExpansion }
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
							? __( 'Discard unsaved changes?', 'pigment' )
							: __(
									'Duplicate current unsaved changes?',
									'pigment'
								)
					}
					onRequestClose={ () => setDraftConfirmation( null ) }
				>
					<Button
						variant="secondary"
						onClick={ () => setDraftConfirmation( null ) }
					>
						{ __( 'Cancel', 'pigment' ) }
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
						{ __( 'Continue', 'pigment' ) }
					</Button>
				</Modal>
			) }
			{ confirm === 'publish' && (
				<PublicationDialog
					design={ editor }
					live={ bootstrap.live }
					busy={ data.busy }
					error={ data.error }
					onClose={ () => setConfirm( '' ) }
					onPublish={ async () => {
						const result = await actions.publish();
						if ( result ) {
							setConfirm( '' );
							setMessage(
								__(
									'Design is now live. The previous live design is a draft.',
									'pigment'
								)
							);
						}
					} }
				/>
			) }
			{ confirm && confirm !== 'publish' && (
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
							setConfirm( '' );
							await actions.deleteDesign( editor );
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
	const root = document.getElementById( 'pigment-root' );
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
