import {
	Button,
	Icon,
	Dropdown,
	ColorPicker,
	Modal,
	Popover,
	TextControl,
	SelectControl,
	RangeControl,
	ToggleControl,
	GradientPicker,
	SearchControl,
	ColorIndicator,
	CustomSelectControl,
} from '@wordpress/components';
import { useId, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	ArrowLeft,
	ArrowLeftRight,
	Check,
	Component,
	ChevronDown,
	ChevronRight,
	Ellipsis,
	ExternalLink,
	Frame,
	Globe,
	Grid2X2,
	Group,
	Image,
	Minus,
	PanelLeft,
	PanelRight,
	Plus,
	RotateCcw,
	Settings,
	SlidersHorizontal,
	Square,
	Type,
} from 'lucide-react';
import {
	NativeNumber,
	PositionField,
	FontPresetField,
	NativeBoxField,
	supportsNativeBox,
	NativeDuotoneField,
} from './native';
export { SearchSelect } from './native';

const chromeIcons = {
	tokens: Component,
	global: Globe,
	palette: Grid2X2,
	styles: SlidersHorizontal,
	settings: Settings,
	layers: PanelLeft,
	inspector: PanelRight,
	plus: Plus,
	minus: Minus,
	back: ArrowLeft,
	swap: ArrowLeftRight,
	external: ExternalLink,
	check: Check,
	chevronDown: ChevronDown,
	chevronRight: ChevronRight,
	frame: Frame,
	block: Square,
	text: Type,
	image: Image,
	group: Group,
	reset: RotateCcw,
	more: Ellipsis,
};

export function ChromeIcon( { name } ) {
	const Glyph = chromeIcons[ name ] || Square;
	return (
		<Glyph
			aria-hidden="true"
			focusable="false"
			className="wpigma-chrome-icon"
			size={ 16 }
			strokeWidth={ 1.8 }
		/>
	);
}

export function Brand( { themeName } ) {
	return (
		<div className="wpigma-brand">
			<svg
				className="wpigma-mark"
				aria-hidden="true"
				focusable="false"
				viewBox="0 0 100 100"
				fill="currentColor"
			>
				<path d="M58.856 2.039C45.98 2.193 33.641 9.35 27.215 20.126C24.214 25.158 22.502 30.98 22.169 37.165C21.873 42.651 22.661 48.424 21.62 53.567C21.008 56.593 19.763 59.401 17.895 61.893C15.716 64.801 12.691 67.279 10.515 70.278C6.901 75.259 5.63 81.676 7.674 87.131C9.85 92.938 15.781 97.655 22.298 98.088C28.524 98.503 35.285 95.008 37.75 89.695C40.018 84.807 38.65 78.382 39.453 72.669C39.915 69.386 41.094 66.339 43.44 64.457C45.645 62.688 48.881 61.948 52.04 61.64C57.687 61.088 63.088 61.913 68.503 61.187C74.729 60.351 80.974 57.466 85.388 53.015C93.981 44.353 95.637 29.763 90.157 19.225C84.544 8.431 71.443 1.889 58.856 2.039Z" />
			</svg>
			<div>
				<strong>Pigment</strong>
				{ themeName && <small>{ themeName }</small> }
			</div>
		</div>
	);
}

export function DesignHeader( {
	themeName,
	design,
	live,
	drafts = [],
	dirty = false,
	busy = false,
	backUrl,
	sidebars,
	onSwitch,
	onNew,
	onRename,
	onDuplicate,
	onDelete,
	onPublish,
	onSave,
	onPreview,
	onUndo,
	onRedo,
	onEditJSON,
	onExport,
	onExportLive,
} ) {
	const isLive = design.status === 'live';
	const status = isLive ? __( 'Live', 'wpigma' ) : __( 'Draft', 'wpigma' );
	const previewLabel = isLive
		? __( 'View site', 'wpigma' )
		: __( 'Preview site', 'wpigma' );
	return (
		<header className="wpigma-header wpigma-design-header">
			<Button
				className="wpigma-header-back"
				href={ backUrl }
				label={ __( 'Back to WordPress', 'wpigma' ) }
				disabled={ ! backUrl }
			>
				<ChromeIcon name="back" />
			</Button>
			<Brand />
			<div className="wpigma-design-breadcrumb">
				<span className="wpigma-design-theme" title={ themeName }>
					{ themeName }
				</span>
				<span className="wpigma-design-separator" aria-hidden="true">
					/
				</span>
				<Dropdown
					className="wpigma-design-switcher"
					popoverProps={ { placement: 'bottom-start' } }
					renderToggle={ ( { isOpen, onToggle } ) => (
						<Button
							className="wpigma-design-switcher-toggle"
							aria-expanded={ isOpen }
							onClick={ onToggle }
						>
							<span
								className="wpigma-design-name"
								title={ design.name }
							>
								{ design.name }
							</span>
							<ChromeIcon name="chevronDown" />
						</Button>
					) }
					renderContent={ ( { onClose } ) => (
						<div className="wpigma-draft-menu-content wpigma-design-menu">
							<div className="wpigma-design-rename">
								<TextControl
									label={ __( 'Design name', 'wpigma' ) }
									hideLabelFromVision
									value={ design.name }
									disabled={ busy }
									onChange={ onRename }
								/>
							</div>
							<div className="wpigma-design-list">
								{ [ live, ...drafts ]
									.filter( Boolean )
									.map( ( record ) => (
										<Button
											key={ record.id }
											className="wpigma-design-choice"
											aria-label={
												record.name +
												' ' +
												( record.status === 'live'
													? __( 'Live', 'wpigma' )
													: __( 'Draft', 'wpigma' ) )
											}
											aria-pressed={
												design.id === record.id
											}
											disabled={ busy }
											onClick={ () => {
												onSwitch( String( record.id ) );
												onClose();
											} }
										>
											<span className="wpigma-design-choice-name">
												{ record.name }
											</span>
											<span
												className={
													'wpigma-design-state' +
													( record.status === 'live'
														? ' is-live'
														: '' )
												}
											>
												{ record.status === 'live'
													? __( 'Live', 'wpigma' )
													: __( 'Draft', 'wpigma' ) }
											</span>
											{ design.id === record.id && (
												<ChromeIcon name="check" />
											) }
										</Button>
									) ) }
							</div>
							<div className="wpigma-draft-menu-actions wpigma-design-new">
								<Button
									disabled={ busy || ! onNew }
									title={ __(
										'Start from live styles',
										'wpigma'
									) }
									onClick={ () => {
										onNew();
										onClose();
									} }
								>
									<ChromeIcon name="plus" />
									{ __( 'New design', 'wpigma' ) }
								</Button>
							</div>
						</div>
					) }
				/>
				<span
					className={
						'wpigma-design-state' + ( isLive ? ' is-live' : '' )
					}
				>
					{ status }
				</span>
			</div>
			<div className="wpigma-header-actions">
				<Button
					className="wpigma-site-action"
					disabled={ ! onPreview || busy || dirty || ! design.id }
					onClick={ onPreview }
					label={ previewLabel }
				>
					<span>{ previewLabel }</span>
					<ChromeIcon name="external" />
				</Button>
				<Button
					variant="primary"
					disabled={
						busy ||
						! design.name.trim() ||
						( !! design.id && ! dirty ) ||
						! onSave
					}
					onClick={ onSave }
				>
					{ __( 'Save', 'wpigma' ) }
				</Button>
				<Dropdown
					className="wpigma-header-more"
					popoverProps={ { placement: 'bottom-end' } }
					renderToggle={ ( { isOpen, onToggle } ) => (
						<Button
							label={ __( 'More actions', 'wpigma' ) }
							aria-expanded={ isOpen }
							onClick={ onToggle }
						>
							<ChromeIcon name="more" />
						</Button>
					) }
					renderContent={ ( { onClose } ) => (
						<div className="wpigma-draft-menu-content wpigma-header-menu">
							<div className="wpigma-menu-section">
								<Button
									disabled={ busy || ! onDuplicate }
									onClick={ () => {
										onDuplicate();
										onClose();
									} }
								>
									{ __( 'Duplicate design', 'wpigma' ) }
								</Button>
								{ ! isLive && (
									<>
										<Button
											disabled={
												busy ||
												! design.id ||
												dirty ||
												! onPublish
											}
											onClick={ () => {
												onPublish();
												onClose();
											} }
										>
											{ __(
												'Publish design…',
												'wpigma'
											) }
										</Button>
										<Button
											isDestructive
											disabled={
												busy ||
												! design.id ||
												! onDelete
											}
											onClick={ () => {
												onDelete();
												onClose();
											} }
										>
											{ __( 'Delete design', 'wpigma' ) }
										</Button>
									</>
								) }
							</div>
							{ sidebars }
							<div className="wpigma-draft-menu-actions">
								<Button
									disabled={
										busy ||
										! onUndo ||
										! design.undo?.length
									}
									onClick={ () => {
										onUndo();
										onClose();
									} }
								>
									{ __( 'Undo', 'wpigma' ) }
								</Button>
								<Button
									disabled={
										busy ||
										! onRedo ||
										! design.redo?.length
									}
									onClick={ () => {
										onRedo();
										onClose();
									} }
								>
									{ __( 'Redo', 'wpigma' ) }
								</Button>
								<Button
									disabled={
										! onPreview ||
										busy ||
										dirty ||
										! design.id
									}
									onClick={ () => {
										onPreview();
										onClose();
									} }
								>
									{ previewLabel }
								</Button>
								<Button
									disabled={ busy || ! onEditJSON }
									onClick={ () => {
										onEditJSON();
										onClose();
									} }
								>
									{ __( 'Edit design JSON', 'wpigma' ) }
								</Button>
								<Button
									disabled={ ! onExport }
									onClick={ () => {
										onExport();
										onClose();
									} }
								>
									{ __( 'Export design JSON', 'wpigma' ) }
								</Button>
								<Button
									disabled={ ! onExportLive }
									onClick={ () => {
										onExportLive();
										onClose();
									} }
								>
									{ __( 'Export live styles', 'wpigma' ) }
								</Button>
							</div>
						</div>
					) }
				/>
			</div>
		</header>
	);
}

export function PublicationDialog( {
	design,
	live,
	onClose,
	onPublish,
	busy = false,
	error = '',
} ) {
	return (
		<Modal
			title={ __( 'Publish design?', 'wpigma' ) }
			onRequestClose={ onClose }
		>
			<p>
				{ __(
					'This will replace the styles on your live website. Both designs will be retained.',
					'wpigma'
				) }
			</p>
			<div className="wpigma-publication-transition">
				<div>
					<strong>{ live.name }</strong>
					<span>{ __( 'Live → Draft', 'wpigma' ) }</span>
				</div>
				<div>
					<strong>{ design.name }</strong>
					<span className="wpigma-design-state is-live">
						{ __( 'Draft → Live', 'wpigma' ) }
					</span>
				</div>
			</div>
			{ error && <p role="alert">{ error }</p> }
			<div className="wpigma-publication-actions">
				<Button
					variant="secondary"
					onClick={ onClose }
					disabled={ busy }
				>
					{ __( 'Cancel', 'wpigma' ) }
				</Button>
				<Button
					variant="primary"
					onClick={ onPublish }
					disabled={ busy }
				>
					{ __( 'Publish design', 'wpigma' ) }
				</Button>
			</div>
		</Modal>
	);
}

export function DraftStatus( { dirty, saved } ) {
	const savedLabel = saved
		? __( 'Saved draft', 'wpigma' )
		: __( 'New draft', 'wpigma' );
	let statusClass = '';
	if ( dirty ) {
		statusClass = ' is-dirty';
	} else if ( saved ) {
		statusClass = ' is-saved';
	}
	return (
		<span className={ 'wpigma-draft-label' + statusClass }>
			{ dirty ? __( 'Unsaved draft', 'wpigma' ) : savedLabel }
		</span>
	);
}

export function NavigationRow( { active, onClick, children } ) {
	return (
		<Button
			className={ 'wpigma-nav-item' + ( active ? ' is-active' : '' ) }
			aria-pressed={ !! active }
			onClick={ onClick }
		>
			{ children }
		</Button>
	);
}

export function DesignSystemNavigation( { selection, onSelect } ) {
	const items = [
		[ 'tokens', __( 'Tokens', 'wpigma' ), 'tokens' ],
		[ 'global-styles', __( 'Global', 'wpigma' ), 'global' ],
	];
	return (
		<nav
			className="wpigma-design-system"
			aria-label={ __( 'Design system', 'wpigma' ) }
		>
			{ items.map( ( [ type, label, icon ] ) => (
				<NavigationRow
					key={ type }
					active={
						selection.type === type ||
						( type === 'global-styles' &&
							selection.type === 'global-settings' )
					}
					onClick={ () =>
						onSelect( {
							type:
								type === 'global-styles' &&
								selection.type === 'global-settings'
									? selection.type
									: type,
						} )
					}
				>
					<ChromeIcon name={ icon } />
					{ label }
				</NavigationRow>
			) ) }
		</nav>
	);
}

/* A disclosure list, not an ARIA tree: selection and expansion are separate
 * native buttons. Each disclosure controls its own nested list. */
export function LayerRow( {
	active,
	expanded,
	onToggle,
	onSelect,
	name,
	icon = 'block',
	nativeIcon,
	kind = 'block',
	containsSelection = false,
	children,
} ) {
	const id = useId();
	const listId = id + '-layers';
	const descriptionId = id + '-selection';
	const isFrame = kind === 'frame';
	let disclosureLabel;
	if ( isFrame && expanded ) {
		disclosureLabel = sprintf(
			/* translators: %s: frame name. */
			__( 'Collapse frame: %s', 'wpigma' ),
			name
		);
	} else if ( isFrame ) {
		disclosureLabel = sprintf(
			/* translators: %s: frame name. */
			__( 'Expand frame: %s', 'wpigma' ),
			name
		);
	} else if ( expanded ) {
		disclosureLabel = sprintf(
			/* translators: %s: block name. */
			__( 'Collapse block: %s', 'wpigma' ),
			name
		);
	} else {
		disclosureLabel = sprintf(
			/* translators: %s: block name. */
			__( 'Expand block: %s', 'wpigma' ),
			name
		);
	}
	return (
		<li className={ isFrame ? 'wpigma-frame-layer' : undefined }>
			<div
				className={
					'wpigma-layer-row' +
					( active ? ' is-active' : '' ) +
					( containsSelection ? ' contains-selection' : '' )
				}
			>
				{ onToggle ? (
					<Button
						className="wpigma-layer-toggle"
						label={ disclosureLabel }
						aria-expanded={ !! expanded }
						aria-controls={ listId }
						onClick={ onToggle }
					>
						<ChromeIcon
							name={ expanded ? 'chevronDown' : 'chevronRight' }
						/>
					</Button>
				) : (
					<span className="wpigma-layer-indent" aria-hidden="true" />
				) }
				<Button
					className="wpigma-layer-name"
					aria-pressed={ !! active }
					aria-describedby={
						containsSelection ? descriptionId : undefined
					}
					onClick={ onSelect }
					title={ name }
				>
					{ nativeIcon ? (
						<span
							className="wpigma-native-block-icon"
							aria-hidden="true"
						>
							<Icon icon={ nativeIcon } size={ 16 } />
						</span>
					) : (
						<ChromeIcon name={ icon } />
					) }
					<span className="wpigma-layer-label">{ name }</span>
				</Button>
				{ containsSelection && (
					<span id={ descriptionId } hidden>
						{ __( 'Contains the selected element', 'wpigma' ) }
					</span>
				) }
			</div>
			{ onToggle && (
				<ul
					id={ listId }
					className="wpigma-layer-tree"
					hidden={ ! expanded }
				>
					{ expanded && children }
				</ul>
			) }
		</li>
	);
}

export function FrameSection( { canAdd, onAdd, children } ) {
	return (
		<section
			className="wpigma-frame-navigator"
			aria-label={ __( 'Frames', 'wpigma' ) }
		>
			<div className="wpigma-section-row">
				<h2 className="wpigma-navigation-heading">
					{ __( 'Frames', 'wpigma' ) }
				</h2>
				<Button
					className="wpigma-add-frame"
					label={ __( 'Add frame', 'wpigma' ) }
					disabled={ ! canAdd }
					onClick={ onAdd }
				>
					<ChromeIcon name="plus" />
				</Button>
			</div>
			{ children }
		</section>
	);
}

/* Source and reset affordance are consistent for every inspector property. */
export function PropertyRow( {
	name,
	source,
	onReset,
	wide = false,
	children,
} ) {
	const sourceLabel = {
		inherited: __( 'Inherited', 'wpigma' ),
		unset: __( 'Not set', 'wpigma' ),
		override: __( 'Override', 'wpigma' ),
	}[ source ];
	return (
		<div
			className={
				'wpigma-field ' + ( wide ? 'is-complex' : 'is-compact' )
			}
		>
			<div className="wpigma-field-heading">
				<div className="wpigma-property-label">
					<strong>{ name }</strong>
					<span className={ 'wpigma-property-source is-' + source }>
						{ sourceLabel }
					</span>
				</div>
				{ onReset && (
					<Button
						className="wpigma-property-reset"
						variant="tertiary"
						label={ __( 'Reset', 'wpigma' ) + ': ' + name }
						onClick={ onReset }
					>
						<ChromeIcon name="reset" />
					</Button>
				) }
			</div>
			<div className="wpigma-property-control">{ children }</div>
		</div>
	);
}

export function InspectorTabs( { mode, onChange } ) {
	return (
		<div className="wpigma-sidebar-tabs">
			{ [
				[ 'styles', __( 'Styles', 'wpigma' ) ],
				[ 'settings', __( 'Settings', 'wpigma' ) ],
			].map( ( [ value, label ] ) => (
				<Button
					key={ value }
					aria-pressed={ mode === value }
					className={ mode === value ? 'is-active' : '' }
					onClick={ () => onChange( value ) }
				>
					{ label }
				</Button>
			) ) }
		</div>
	);
}

export function InspectorHeading( { title, description } ) {
	return (
		<div className="wpigma-inspector-heading">
			<h2>{ title }</h2>
			{ description && <small>{ description }</small> }
		</div>
	);
}

export function SidebarToggles( {
	leftCollapsed,
	rightCollapsed,
	onToggleLeft,
	onToggleRight,
} ) {
	return (
		<div
			className="wpigma-sidebar-toggles"
			role="group"
			aria-label={ __( 'Sidebars', 'wpigma' ) }
		>
			<p className="wpigma-design-menu-heading">
				{ __( 'View', 'wpigma' ) }
			</p>
			<Button
				label={ __( 'Layers', 'wpigma' ) }
				aria-pressed={ ! leftCollapsed }
				onClick={ onToggleLeft }
			>
				<ChromeIcon name="layers" />
				<span>{ __( 'Layers', 'wpigma' ) }</span>
				{ ! leftCollapsed && <ChromeIcon name="check" /> }
			</Button>
			<Button
				label={ __( 'Inspector', 'wpigma' ) }
				aria-pressed={ ! rightCollapsed }
				onClick={ onToggleRight }
			>
				<ChromeIcon name="inspector" />
				<span>{ __( 'Inspector', 'wpigma' ) }</span>
				{ ! rightCollapsed && <ChromeIcon name="check" /> }
			</Button>
		</div>
	);
}

export function MobileTabs( { active, onChange, onAdd, canAdd = false } ) {
	const items = [
		[ 'layers', __( 'Layers', 'wpigma' ), 'layers' ],
		[ 'canvas', __( 'Canvas', 'wpigma' ), 'frame' ],
		[ 'inspector', __( 'Inspect', 'wpigma' ), 'styles' ],
	];
	return (
		<div
			className="wpigma-mobile-tabs"
			data-has-add={ !! onAdd }
			role="group"
			aria-label={ __( 'Workspace tools', 'wpigma' ) }
		>
			{ items.map( ( [ value, label, icon ] ) => (
				<Button
					key={ value }
					data-mobile-tool={ value }
					aria-pressed={ active === value }
					className={ active === value ? 'is-active' : '' }
					onClick={ () =>
						onChange( active === value ? 'canvas' : value )
					}
				>
					<ChromeIcon name={ icon } />
					{ label }
				</Button>
			) ) }
			{ onAdd && (
				<Button disabled={ ! canAdd } onClick={ onAdd }>
					<ChromeIcon name="plus" />
					{ __( 'Add frame', 'wpigma' ) }
				</Button>
			) }
		</div>
	);
}

const sheetStops = [ 32, 55, 90 ];

function MobileSheetControls( { panel, height, onHeight, onDrag, onClose } ) {
	const drag = useRef( null );
	const moved = useRef( false );
	const nextHeight = () =>
		onHeight(
			sheetStops[
				( sheetStops.indexOf( height ) + 1 ) % sheetStops.length
			]
		);
	return (
		<div className="wpigma-mobile-sheet-controls">
			<Button
				className="wpigma-sheet-grabber"
				label={ __( 'Resize panel', 'wpigma' ) }
				onPointerDown={ ( event ) => {
					if ( event.button !== 0 ) {
						return;
					}
					const layout =
						event.currentTarget.closest( '.wpigma-layout' );
					drag.current = {
						y: event.clientY,
						height: layout.clientHeight,
					};
					moved.current = false;
					event.currentTarget.setPointerCapture( event.pointerId );
				} }
				onPointerMove={ ( event ) => {
					if ( ! drag.current?.height ) {
						return;
					}
					const delta = drag.current.y - event.clientY;
					if ( Math.abs( delta ) > 5 ) {
						moved.current = true;
					}
					if ( moved.current ) {
						onDrag(
							Math.max(
								25,
								Math.min(
									95,
									height +
										( delta / drag.current.height ) * 100
								)
							)
						);
					}
				} }
				onPointerUp={ ( event ) => {
					if ( moved.current && drag.current?.height ) {
						const target =
							height +
							( ( drag.current.y - event.clientY ) /
								drag.current.height ) *
								100;
						onHeight(
							sheetStops.reduce( ( best, stop ) =>
								Math.abs( stop - target ) <
								Math.abs( best - target )
									? stop
									: best
							)
						);
					}
					drag.current = null;
					onDrag( null );
				} }
				onPointerCancel={ () => {
					drag.current = null;
					moved.current = false;
					onDrag( null );
				} }
				onClick={ () => {
					if ( ! moved.current ) {
						nextHeight();
					}
					moved.current = false;
				} }
			>
				<span aria-hidden="true" />
			</Button>
			<span className="wpigma-sheet-label">
				{ panel === 'layers'
					? __( 'Layers', 'wpigma' )
					: __( 'Inspector', 'wpigma' ) }
			</span>
			<Button className="wpigma-sheet-close" onClick={ onClose }>
				{ __( 'Done', 'wpigma' ) }
			</Button>
		</div>
	);
}

export function WorkspaceLayout( {
	left,
	canvas,
	inspector,
	handles,
	leftCollapsed = false,
	rightCollapsed = false,
	mobilePanel = 'canvas',
	onMobilePanelChange,
	panelWidths = { left: 240, right: 320 },
} ) {
	const [ height, setHeight ] = useState( 55 );
	const [ dragHeight, setDragHeight ] = useState( null );
	const layout = useRef();
	const close = () => {
		onMobilePanelChange?.( 'canvas' );
		layout.current
			?.closest( '.wpigma-app' )
			?.querySelector( '[data-mobile-tool="canvas"]' )
			?.focus();
	};
	const controls = ( panel ) =>
		onMobilePanelChange && (
			<MobileSheetControls
				panel={ panel }
				height={ height }
				onHeight={ setHeight }
				onDrag={ setDragHeight }
				onClose={ close }
			/>
		);
	return (
		<div
			ref={ layout }
			className={
				'wpigma-layout' +
				( leftCollapsed ? ' is-left-collapsed' : '' ) +
				( rightCollapsed ? ' is-right-collapsed' : '' )
			}
			data-panel={ mobilePanel }
			data-sheet-dragging={ dragHeight !== null ? 'true' : undefined }
			style={ {
				'--left-preferred': panelWidths.left + 'px',
				'--right-preferred': panelWidths.right + 'px',
				'--wpigma-sheet-height': ( dragHeight ?? height ) + '%',
			} }
		>
			<aside className="wpigma-left">
				{ controls( 'layers' ) }
				{ left }
			</aside>
			{ canvas }
			<aside className="wpigma-inspector">
				{ controls( 'inspector' ) }
				{ inspector }
			</aside>
			{ handles }
		</div>
	);
}

/* Shared frame chrome. Canvas retains ownership of drag and selection state. */
export function FrameHeader( {
	frame,
	onToggleRenderer,
	onConfigure,
	...events
} ) {
	const editor = frame.renderer === 'editor';
	return (
		<header className="wpigma-frame-bar" { ...events }>
			<span className="wpigma-frame-name" title={ frame.name }>
				{ frame.name }
			</span>
			<span className="wpigma-frame-size">
				{ frame.width } × { frame.height }
			</span>
			<div
				className="wpigma-renderer-switch"
				role="group"
				aria-label={ __( 'Preview renderer', 'wpigma' ) }
				data-renderer={ frame.renderer }
			>
				<span
					className="wpigma-renderer-indicator"
					aria-hidden="true"
				/>
				<Button
					className="wpigma-renderer-option"
					aria-pressed={ editor }
					disabled={ frame.source === 'url' }
					onClick={ ( event ) => {
						event.stopPropagation();
						if ( ! editor ) {
							onToggleRenderer();
						}
					} }
				>
					{ __( 'Editor', 'wpigma' ) }
				</Button>
				<Button
					className="wpigma-renderer-option"
					aria-pressed={ ! editor }
					disabled={ frame.source === 'url' }
					onClick={ ( event ) => {
						event.stopPropagation();
						if ( editor ) {
							onToggleRenderer();
						}
					} }
				>
					{ __( 'Front end', 'wpigma' ) }
				</Button>
			</div>
			<Button
				size="small"
				label={ __( 'Edit frame', 'wpigma' ) }
				onClick={ onConfigure }
			>
				<ChromeIcon name="more" />
			</Button>
		</header>
	);
}

export function CanvasToolbar( {
	canAdd,
	focus,
	zoom,
	hasSelection,
	onAdd,
	onModeChange,
	onZoomChange,
	onFit,
} ) {
	return (
		<div className="wpigma-floating-tools">
			<Button variant="primary" disabled={ ! canAdd } onClick={ onAdd }>
				<ChromeIcon name="plus" /> { __( 'Add frame', 'wpigma' ) }
			</Button>
			<div className="wpigma-segment">
				<Button
					aria-pressed={ focus }
					className={ focus ? 'is-active' : '' }
					onClick={ () => onModeChange( 'focus' ) }
				>
					{ __( 'Focus', 'wpigma' ) }
				</Button>
				<Button
					aria-pressed={ ! focus }
					className={ ! focus ? 'is-active' : '' }
					onClick={ () => onModeChange( 'canvas' ) }
				>
					{ __( 'Canvas', 'wpigma' ) }
				</Button>
			</div>
			{ ! focus && (
				<div className="wpigma-segment wpigma-zoom">
					<Button
						label={ __( 'Zoom out', 'wpigma' ) }
						disabled={ zoom <= 10 }
						onClick={ () => onZoomChange( zoom - 10 ) }
					>
						<ChromeIcon name="minus" />
					</Button>
					<span>{ zoom }%</span>
					<Button
						label={ __( 'Zoom in', 'wpigma' ) }
						disabled={ zoom >= 100 }
						onClick={ () => onZoomChange( zoom + 10 ) }
					>
						<ChromeIcon name="plus" />
					</Button>
					<Button
						title={ __( 'Fit all frames (Shift + 1)', 'wpigma' ) }
						onClick={ () => onFit( false ) }
					>
						{ __( 'Fit', 'wpigma' ) }
					</Button>
					<Button
						disabled={ ! hasSelection }
						title={ __(
							'Fit selected frame (Shift + 2)',
							'wpigma'
						) }
						onClick={ () => onFit( true ) }
					>
						{ __( 'Fit selection', 'wpigma' ) }
					</Button>
				</div>
			) }
		</div>
	);
}

/* Keep the native WordPress value as the contract. Never infer a reference
 * from a matching hex value: different presets may have the same colour. */
function colourReference( value ) {
	return (
		/^var:preset\|color\|([^|]+)$/.exec( value || '' )?.[ 1 ] ||
		/^var\(\s*--wp--preset--color--([\w-]+)\s*\)$/.exec(
			value || ''
		)?.[ 1 ]
	);
}

function isLiteralColour( value ) {
	return (
		typeof value === 'string' &&
		! /\bvar\s*\(/i.test( value ) &&
		! /^(?:inherit|initial|unset|revert|revert-layer|currentcolor)$/i.test(
			value
		) &&
		window.CSS.supports( 'color', value )
	);
}

function ColourSwatch( { colour } ) {
	return (
		<span className="wpigma-colour-swatch" aria-hidden="true">
			{ isLiteralColour( colour ) && (
				<ColorIndicator colorValue={ colour } />
			) }
		</span>
	);
}

function CustomColour( { initialValue, onApply, allowExpressions } ) {
	const [ draft, setDraft ] = useState( initialValue || '' );
	const value = draft.trim();
	const valid =
		isLiteralColour( value ) ||
		( allowExpressions &&
			! colourReference( value ) &&
			window.CSS.supports( 'color', value ) );
	const hex = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(
		value
	)
		? value
		: '#000000';
	return (
		<div className="wpigma-colour-custom">
			<ColorPicker color={ hex } onChange={ setDraft } enableAlpha />
			<TextControl
				label={ __( 'CSS colour', 'wpigma' ) }
				value={ draft }
				onChange={ setDraft }
				help={ __(
					'Enter a colour or use the picker above.',
					'wpigma'
				) }
			/>
			<Button
				variant="primary"
				disabled={ ! valid }
				onClick={ () => onApply( value ) }
			>
				{ __( 'Apply colour', 'wpigma' ) }
			</Button>
		</div>
	);
}

function ColourChooser( { value, tokens, onChange, allowTokens, onClose } ) {
	const slug = colourReference( value );
	const selected = tokens.find( ( token ) => token.slug === slug );
	const hasTokens = allowTokens && tokens.length > 0;
	const [ mode, setMode ] = useState(
		hasTokens && ( slug || ! value ) ? 'tokens' : 'custom'
	);
	const [ query, setQuery ] = useState( '' );
	const choose = ( next ) => {
		onChange( next );
		onClose?.();
	};
	const matches = tokens.filter( ( token ) =>
		( ( token.name || '' ) + ' ' + token.slug + ' ' + token.color )
			.toLowerCase()
			.includes( query.trim().toLowerCase() )
	);
	return (
		<div className="wpigma-colour-chooser">
			{ hasTokens && (
				<div
					className="wpigma-colour-modes"
					role="group"
					aria-label={ __( 'Colour source', 'wpigma' ) }
				>
					<Button
						aria-pressed={ mode === 'tokens' }
						onClick={ () => setMode( 'tokens' ) }
					>
						{ __( 'Tokens', 'wpigma' ) }
					</Button>
					<Button
						aria-pressed={ mode === 'custom' }
						onClick={ () => setMode( 'custom' ) }
					>
						{ __( 'Custom', 'wpigma' ) }
					</Button>
				</div>
			) }
			{ hasTokens && mode === 'tokens' && (
				<>
					<SearchControl
						label={ __( 'Search colour tokens', 'wpigma' ) }
						hideLabelFromVision
						placeholder={ __( 'Search tokens…', 'wpigma' ) }
						value={ query }
						onChange={ setQuery }
					/>
					<div className="wpigma-colour-options">
						{ matches.map( ( token ) => (
							<Button
								key={ token.slug }
								className="wpigma-colour-option"
								aria-pressed={ slug === token.slug }
								onClick={ () =>
									choose( 'var:preset|color|' + token.slug )
								}
							>
								<ColourSwatch colour={ token.color } />
								<span className="wpigma-colour-option-label">
									<strong>
										{ token.name || token.slug }
									</strong>
									<small>{ token.color }</small>
								</span>
							</Button>
						) ) }
						{ ! matches.length && (
							<p className="wpigma-muted">
								{ __( 'No matching colour tokens.', 'wpigma' ) }
							</p>
						) }
					</div>
				</>
			) }
			{ ( ! hasTokens || mode === 'custom' ) && (
				<CustomColour
					key={ value }
					initialValue={ slug ? selected?.color : value }
					onApply={ choose }
					allowExpressions={ allowTokens }
				/>
			) }
		</div>
	);
}

/* Controlled colour field for WPigma chrome. Literal-only inline mode is
 * used when defining a palette or duotone, not when referencing a token. */
export function ColourField( {
	label,
	value,
	tokens = [],
	onChange,
	allowTokens = true,
	inline = false,
	disabled = false,
} ) {
	const [ anchor, setAnchor ] = useState( null );
	const slug = colourReference( value );
	const token = tokens.find( ( item ) => item.slug === slug );
	let display = value || __( 'Not set', 'wpigma' );
	let description = __( 'Custom colour', 'wpigma' );
	if ( slug ) {
		display = token?.name || slug;
		description = token
			? __( 'Linked token', 'wpigma' )
			: __( 'Missing token', 'wpigma' );
	} else if ( ! value ) {
		description = __( 'Choose colour', 'wpigma' );
	}
	const close = () => setAnchor( null );
	const chooser = (
		<ColourChooser
			value={ value }
			tokens={ tokens }
			onChange={ onChange }
			allowTokens={ allowTokens }
			onClose={ inline ? undefined : close }
		/>
	);
	if ( inline ) {
		return (
			<fieldset className="wpigma-colour-inline" disabled={ disabled }>
				<legend>{ label }</legend>
				{ chooser }
			</fieldset>
		);
	}
	const narrow = window.matchMedia( '(max-width: 900px)' ).matches;
	return (
		<div className="wpigma-colour-field">
			<Button
				className="wpigma-colour-trigger"
				variant="secondary"
				aria-label={ label }
				aria-expanded={ !! anchor }
				aria-haspopup="dialog"
				disabled={ disabled }
				onClick={ ( event ) =>
					setAnchor( anchor ? null : event.currentTarget )
				}
			>
				<ColourSwatch colour={ slug ? token?.color : value } />
				<span className="wpigma-colour-option-label">
					<strong>{ display }</strong>
					<small>{ description }</small>
				</span>
				<ChromeIcon name="chevronDown" />
			</Button>
			{ anchor && narrow && (
				<Modal
					title={ label }
					className="wpigma-colour-modal"
					onRequestClose={ close }
				>
					{ chooser }
				</Modal>
			) }
			{ anchor && ! narrow && (
				<Popover
					anchor={ anchor }
					placement="bottom-start"
					className="wpigma-colour-popover"
					onClose={ close }
					focusOnMount="firstElement"
				>
					<div role="dialog" aria-label={ label }>
						{ chooser }
					</div>
				</Popover>
			) }
		</div>
	);
}

/* Native theme.json preset metadata. The server still owns property support
 * and resolution. These entries only choose suitable controls and references. */
export const PRESET_FIELDS = {
	color: { path: [ 'color', 'palette' ], key: 'color' },
	gradient: { path: [ 'color', 'gradients' ], key: 'gradient' },
	'font-size': { path: [ 'typography', 'fontSizes' ], key: 'size' },
	'font-family': {
		path: [ 'typography', 'fontFamilies' ],
		key: 'fontFamily',
	},
	spacing: { path: [ 'spacing', 'spacingSizes' ], key: 'size' },
	shadow: { path: [ 'shadow', 'presets' ], key: 'shadow' },
	'text-shadow': {
		path: [ 'typography', 'textShadowPresets' ],
		key: 'textShadow',
	},
	'border-radius': { path: [ 'border', 'radiusSizes' ], key: 'size' },
	dimension: { path: [ 'dimensions', 'dimensionSizes' ], key: 'size' },
	'aspect-ratio': { path: [ 'dimensions', 'aspectRatios' ], key: 'ratio' },
	duotone: { path: [ 'color', 'duotone' ], key: 'colors' },
};

const choices = ( values ) =>
	values.map( ( value ) => ( { value, label: value } ) );
const enumFields = {
	'typography.fontStyle': [ 'normal', 'italic', 'oblique' ],
	'typography.fontWeight': [
		'100',
		'200',
		'300',
		'400',
		'500',
		'600',
		'700',
		'800',
		'900',
		'normal',
		'bold',
		'lighter',
		'bolder',
	],
	'typography.textAlign': [
		'start',
		'left',
		'center',
		'right',
		'end',
		'justify',
	],
	'typography.textDecoration': [
		'none',
		'underline',
		'overline',
		'line-through',
	],
	'typography.textTransform': [
		'none',
		'uppercase',
		'lowercase',
		'capitalize',
	],
	'typography.writingMode': [ 'horizontal-tb', 'vertical-rl', 'vertical-lr' ],
	'border.style': [
		'none',
		'solid',
		'dashed',
		'dotted',
		'double',
		'groove',
		'ridge',
		'inset',
		'outset',
		'hidden',
	],
	'outline.style': [
		'none',
		'solid',
		'dashed',
		'dotted',
		'double',
		'groove',
		'ridge',
		'inset',
		'outset',
		'auto',
	],
	'background.backgroundPosition': [
		'center center',
		'left top',
		'center top',
		'right top',
		'left center',
		'right center',
		'left bottom',
		'center bottom',
		'right bottom',
	],
	'background.backgroundRepeat': [
		'no-repeat',
		'repeat',
		'repeat-x',
		'repeat-y',
		'round',
		'space',
	],
	'background.backgroundSize': [ 'auto', 'cover', 'contain' ],
	'background.backgroundAttachment': [ 'scroll', 'fixed', 'local' ],
	'background.backgroundClip': [
		'border-box',
		'padding-box',
		'content-box',
		'text',
	],
};
const cssName = ( name ) =>
	name.replace( /[A-Z]/g, ( char ) => '-' + char.toLowerCase() );
const dimension = ( css, preset, unitless = false ) => ( {
	kind: 'dimension',
	css,
	preset,
	unitless,
} );
const preset = ( css, key ) => ( { kind: 'preset', css, preset: key } );
const styleFields = {
	'color.text': { kind: 'colour' },
	'color.background': { kind: 'colour' },
	'color.gradient': preset( 'background-image', 'gradient' ),
	'background.gradient': preset( 'background-image', 'gradient' ),
	'border.color': { kind: 'colour' },
	'outline.color': { kind: 'colour' },
	'border.radius': {
		kind: 'radius',
		css: 'border-radius',
		preset: 'border-radius',
	},
	'border.width': dimension( 'border-width' ),
	'outline.width': dimension( 'outline-width' ),
	'outline.offset': dimension( 'outline-offset' ),
	'spacing.padding': { kind: 'box', css: 'padding', preset: 'spacing' },
	'spacing.margin': { kind: 'box', css: 'margin', preset: 'spacing' },
	'spacing.blockGap': {
		kind: 'box',
		css: 'gap',
		preset: 'spacing',
		axes: true,
	},
	'typography.fontFamily': preset( 'font-family', 'font-family' ),
	'typography.fontSize': dimension( 'font-size', 'font-size' ),
	'typography.lineHeight': dimension( 'line-height', undefined, true ),
	'typography.letterSpacing': dimension( 'letter-spacing' ),
	'typography.textIndent': dimension( 'text-indent' ),
	'typography.textColumns': { kind: 'number', css: 'column-count' },
	'typography.textShadow': preset( 'text-shadow', 'text-shadow' ),
	'dimensions.aspectRatio': preset( 'aspect-ratio', 'aspect-ratio' ),
	'dimensions.width': dimension( 'width', 'dimension' ),
	'dimensions.height': dimension( 'height', 'dimension' ),
	'dimensions.minWidth': dimension( 'min-width', 'dimension' ),
	'dimensions.minHeight': dimension( 'min-height', 'dimension' ),
	'background.backgroundImage': { kind: 'image' },
	'filter.duotone': { kind: 'duotone', preset: 'duotone' },
	shadow: preset( 'box-shadow', 'shadow' ),
};
const booleanSettings = {
	background: [
		'backgroundClip',
		'backgroundImage',
		'backgroundSize',
		'gradient',
	],
	border: [ 'color', 'radius', 'style', 'width' ],
	color: [
		'background',
		'custom',
		'customDuotone',
		'customGradient',
		'defaultDuotone',
		'defaultGradients',
		'defaultPalette',
		'link',
		'heading',
		'button',
		'caption',
		'text',
	],
	dimensions: [
		'aspectRatio',
		'defaultAspectRatios',
		'height',
		'minHeight',
		'minWidth',
		'width',
	],
	layout: [ 'allowEditing', 'allowCustomContentAndWideSize' ],
	lightbox: [ 'enabled', 'allowEditing' ],
	position: [ 'fixed', 'sticky' ],
	blockVisibility: [ 'allowEditing' ],
	spacing: [
		'customSpacingSize',
		'defaultSpacingSizes',
		'blockGap',
		'margin',
		'padding',
	],
	shadow: [ 'defaultPresets' ],
	typography: [
		'customFontSize',
		'defaultFontSizes',
		'dropCap',
		'fontStyle',
		'fontWeight',
		'letterSpacing',
		'lineHeight',
		'textAlign',
		'textColumns',
		'textDecoration',
		'textTransform',
		'textShadow',
		'defaultTextShadowPresets',
		'writingMode',
	],
};

export function fieldDefinition( mode, group, name ) {
	if ( mode === 'settings' ) {
		if (
			( booleanSettings[ group ] || [] ).includes( name ) ||
			[ 'appearanceTools', 'useRootPaddingAwareAlignments' ].includes(
				name
			)
		) {
			return { kind: 'boolean' };
		}
		if (
			group === 'viewport' ||
			( group === 'layout' &&
				[ 'contentSize', 'wideSize' ].includes( name ) )
		) {
			return dimension( 'width' );
		}
		if ( group === 'typography' && name === 'fluid' ) {
			return { kind: 'fluid' };
		}
		if ( group === 'spacing' && name === 'spacingScale' ) {
			return { kind: 'scale' };
		}
		if ( group === 'typography' && name === 'textIndent' ) {
			return {
				kind: 'setting-choice',
				options: [ 'false', 'true', 'subsequent' ],
			};
		}
		if ( group === 'spacing' && name === 'units' ) {
			return { kind: 'units' };
		}
		return null;
	}
	const key = group ? group + '.' + name : name;
	if ( enumFields[ key ] ) {
		return {
			kind: 'choice',
			css: cssName( name === 'style' ? group + '-style' : name ),
			options: enumFields[ key ],
		};
	}
	return styleFields[ key ] || null;
}

function referencedSlug( value, type ) {
	if ( typeof value !== 'string' || ! type ) {
		return undefined;
	}
	const prefix = 'var:preset|' + type + '|';
	if ( value.startsWith( prefix ) ) {
		return value.slice( prefix.length );
	}
	const cssPrefix = 'var(--wp--preset--' + type + '--';
	if ( value.startsWith( cssPrefix ) && value.endsWith( ')' ) ) {
		return value.slice( cssPrefix.length, -1 );
	}
	return undefined;
}

function literalValue( value, definition, tokens ) {
	const slug = referencedSlug( value, definition.preset );
	const metadata = PRESET_FIELDS[ definition.preset ];
	if ( slug && metadata ) {
		return tokens.find( ( item ) => item.slug === slug )?.[ metadata.key ];
	}
	return value;
}

function ValueSample( { definition, value } ) {
	if (
		typeof value !== 'string' ||
		! window.CSS.supports( definition.css || 'width', value ) ||
		/url\s*\(/i.test( value )
	) {
		return null;
	}
	let style = {};
	let content = 'Aa';
	const property = definition.css;
	if ( property === 'border-radius' ) {
		style = { borderRadius: value };
		content = '';
	} else if ( property === 'background-image' ) {
		style = { backgroundImage: value };
		content = '';
	} else if ( property === 'box-shadow' ) {
		style = { boxShadow: value };
		content = '';
	} else if ( property === 'text-shadow' ) {
		style = { textShadow: value };
	} else if ( property === 'font-family' ) {
		style = { fontFamily: value };
	} else if ( property === 'font-size' ) {
		style = { fontSize: value };
	} else if ( property === 'aspect-ratio' ) {
		style = { aspectRatio: value, width: 'auto', maxWidth: '100%' };
		content = '';
	} else {
		return null;
	}
	return (
		<span
			aria-hidden="true"
			className="wpigma-value-sample"
			style={ style }
		>
			{ content }
		</span>
	);
}

function ShadowBuilder( { text, onChange, initial: shadow } ) {
	const update = ( key, value ) => {
		const next = { ...shadow, [ key ]: value };
		const lengths = [ next.x, next.y, next.blur ];
		if ( ! text ) {
			lengths.push( next.spread );
		}
		onChange(
			lengths.map( ( length ) => length + 'px' ).join( ' ' ) +
				' ' +
				next.colour +
				( next.inset ? ' inset' : '' )
		);
	};
	return (
		<div className="wpigma-value-custom">
			{ [ 'x', 'y', 'blur', ...( text ? [] : [ 'spread' ] ) ].map(
				( key ) => (
					<RangeControl
						key={ key }
						label={
							{
								x: __( 'Horizontal offset', 'wpigma' ),
								y: __( 'Vertical offset', 'wpigma' ),
								blur: __( 'Blur', 'wpigma' ),
								spread: __( 'Spread', 'wpigma' ),
							}[ key ]
						}
						min={
							key === 'blur' ? 0 : Math.min( -40, shadow[ key ] )
						}
						max={ Math.max( 80, shadow[ key ] ) }
						value={ shadow[ key ] }
						onChange={ ( next ) => update( key, next ) }
					/>
				)
			) }
			<ColourField
				label={ __( 'Shadow colour', 'wpigma' ) }
				value={ shadow.colour }
				allowTokens={ false }
				inline
				onChange={ ( next ) => update( 'colour', next ) }
			/>
		</div>
	);
}

function splitShadowLayers( value ) {
	if ( ! value || value === 'none' ) {
		return [];
	}
	const layers = [];
	let depth = 0;
	let start = 0;
	for ( let index = 0; index < value.length; index++ ) {
		const char = value[ index ];
		if ( char === '(' ) {
			depth++;
		} else if ( char === ')' ) {
			depth--;
		} else if ( char === ',' && depth === 0 ) {
			layers.push( value.slice( start, index ).trim() );
			start = index + 1;
		}
	}
	layers.push( value.slice( start ).trim() );
	return layers;
}

/* Recognise the simple px subset only; do not guess at CSS expressions. */
function simpleShadowValue( value, text ) {
	const parts = value
		.trim()
		.match(
			/^(inset\s+)?(-?\d*\.?\d+px|0)\s+(-?\d*\.?\d+px|0)(?:\s+(-?\d*\.?\d+px|0))?(?:\s+(-?\d*\.?\d+px|0))?\s+(.+?)(\s+inset)?$/
		);
	if ( ! parts ) {
		return null;
	}
	const [ , leadingInset, x, y, blur, spread, colour, trailingInset ] = parts;
	const inset = !! ( leadingInset || trailingInset );
	if (
		( text && ( inset || spread !== undefined ) ) ||
		! isLiteralColour( colour ) ||
		parseFloat( blur || '0' ) < 0
	) {
		return null;
	}
	return {
		x: parseFloat( x ),
		y: parseFloat( y ),
		blur: parseFloat( blur || '0' ),
		spread: parseFloat( spread || '0' ),
		colour,
		inset,
	};
}

function ShadowLayers( { value, text, onChange } ) {
	const [ layers, setLayers ] = useState( () => splitShadowLayers( value ) );
	const [ editing, setEditing ] = useState( -1 );
	const update = ( next ) => {
		setLayers( next );
		onChange( next.join( ', ' ) || 'none' );
	};
	return (
		<div className="wpigma-shadow-layers">
			{ layers.map( ( layer, index ) => (
				<div key={ index } className="wpigma-shadow-layer">
					<TextControl
						label={
							__( 'Shadow layer', 'wpigma' ) + ' ' + ( index + 1 )
						}
						value={ layer }
						onChange={ ( next ) =>
							update(
								layers.map( ( previous, position ) =>
									position === index ? next : previous
								)
							)
						}
					/>
					<div className="wpigma-shadow-layer-actions">
						<Button
							variant="tertiary"
							aria-expanded={ editing === index }
							disabled={ ! simpleShadowValue( layer, text ) }
							onClick={ () =>
								setEditing( editing === index ? -1 : index )
							}
						>
							{ __( 'Visual editor', 'wpigma' ) }
						</Button>
						<Button
							variant="tertiary"
							disabled={ index === 0 }
							label={ __( 'Move shadow up', 'wpigma' ) }
							onClick={ () => {
								const next = [ ...layers ];
								[ next[ index - 1 ], next[ index ] ] = [
									next[ index ],
									next[ index - 1 ],
								];
								setEditing( -1 );
								update( next );
							} }
						>
							↑
						</Button>
						<Button
							variant="tertiary"
							isDestructive
							onClick={ () => {
								setEditing( -1 );
								update(
									layers.filter(
										( _, position ) => position !== index
									)
								);
							} }
						>
							{ __( 'Remove', 'wpigma' ) }
						</Button>
					</div>
					{ editing === index && simpleShadowValue( layer, text ) && (
						<ShadowBuilder
							text={ text }
							initial={ simpleShadowValue( layer, text ) }
							onChange={ ( next ) =>
								update(
									layers.map( ( previous, position ) =>
										position === index ? next : previous
									)
								)
							}
						/>
					) }
				</div>
			) ) }
			<Button
				variant="secondary"
				onClick={ () =>
					update( [
						...layers,
						text ? '0 2px 4px #0003' : '0 4px 12px #0003',
					] )
				}
			>
				{ __( 'Add shadow layer', 'wpigma' ) }
			</Button>
		</div>
	);
}

function CustomValue( {
	label,
	value,
	definition,
	onChange,
	units,
	allowTokens,
} ) {
	const [ draft, setDraft ] = useState( String( value ?? '' ) );
	const [ simpleShadow, setSimpleShadow ] = useState( false );
	const match = /^(-?\d*\.?\d+)([a-z%]*)$/i.exec( draft );
	const isDimension = [ 'dimension', 'radius', 'box' ].includes(
		definition.kind
	);
	const numeric = isDimension || definition.kind === 'number';
	const [ advanced, setAdvanced ] = useState( !! draft && ! match );
	const useNumeric = numeric && ! advanced;
	const allowedUnits = [
		...new Set( [
			...( definition.unitless || match?.[ 2 ] === '' ? [ '' ] : [] ),
			...( Array.isArray( units ) ? units : [ 'px', 'rem', 'em', '%' ] ),
			...( match?.[ 2 ] ? [ match[ 2 ] ] : [] ),
		] ),
	];
	const valid =
		!! draft.trim() &&
		window.CSS.supports( definition.css || 'width', draft.trim() ) &&
		( definition.css !== 'background-image' ||
			! /url\s*\(/i.test( draft ) ) &&
		( allowTokens || ! /\bvar\s*\(/i.test( draft ) );
	const canSlide =
		isDimension &&
		! advanced &&
		( ! draft || ( match && match[ 2 ] === 'px' ) );
	return (
		<div className="wpigma-value-custom">
			<ValueSample definition={ definition } value={ draft } />
			{ canSlide && definition.css === 'border-radius' && (
				<RangeControl
					label={ __( 'Corner radius (px)', 'wpigma' ) }
					withInputField={ false }
					value={ match ? Number( match[ 1 ] ) : 0 }
					min={ 0 }
					max={ Math.max( 64, Number( match?.[ 1 ] || 0 ) ) }
					onChange={ ( next ) => {
						setDraft( next + 'px' );
					} }
				/>
			) }
			{ definition.css === 'background-image' && (
				<GradientPicker
					value={
						/^(linear|radial)-gradient\(/i.test( draft )
							? draft
							: null
					}
					gradients={ [] }
					clearable={ false }
					onChange={ ( next ) => setDraft( next || '' ) }
				/>
			) }
			{ [ 'box-shadow', 'text-shadow' ].includes( definition.css ) && (
				<>
					<Button
						variant="tertiary"
						aria-expanded={ simpleShadow }
						onClick={ () => setSimpleShadow( ! simpleShadow ) }
					>
						{ __( 'Edit shadow layers…', 'wpigma' ) }
					</Button>
					{ simpleShadow && (
						<ShadowLayers
							value={ draft }
							text={ definition.css === 'text-shadow' }
							onChange={ setDraft }
						/>
					) }
				</>
			) }
			{ ! simpleShadow && (
				<div className="wpigma-value-input">
					{ useNumeric ? (
						<NativeNumber
							label={ label }
							value={ draft }
							units={ allowedUnits }
							dimension={ isDimension }
							onChange={ setDraft }
						/>
					) : (
						<TextControl
							label={ label }
							value={ draft }
							onChange={ setDraft }
						/>
					) }
				</div>
			) }
			{ numeric && (
				<Button
					variant="tertiary"
					onClick={ () => {
						if ( ! match && advanced ) {
							// Clear only the uncommitted draft; never write on mode switch.
							setDraft( '' );
						}
						setAdvanced( ! advanced );
					} }
				>
					{ advanced
						? __( 'Use number and unit', 'wpigma' )
						: __( 'Enter CSS expression…', 'wpigma' ) }
				</Button>
			) }
			<Button
				variant="primary"
				disabled={ ! valid }
				onClick={ () => onChange( draft.trim() ) }
			>
				{ __( 'Apply value', 'wpigma' ) }
			</Button>
			{ !! draft && ! valid && (
				<small>{ __( 'Enter a valid CSS value.', 'wpigma' ) }</small>
			) }
		</div>
	);
}

function VisualChoices( { definition, value, onChange, label } ) {
	if ( definition.css === 'background-position' ) {
		return (
			<PositionField
				label={ label }
				value={ value }
				onChange={ onChange }
			/>
		);
	}
	if ( definition.css !== 'text-align' ) {
		return null;
	}
	const labels = {
		left: __( 'Left', 'wpigma' ),
		center: __( 'Centre', 'wpigma' ),
		right: __( 'Right', 'wpigma' ),
		justify: __( 'Justify', 'wpigma' ),
	};
	return (
		<div
			className="wpigma-visual-choices is-alignment"
			role="group"
			aria-label={ label }
		>
			{ Object.entries( labels ).map( ( [ option, name ] ) => (
				<Button
					key={ option }
					label={ name }
					aria-pressed={ value === option }
					onClick={ () => onChange( option ) }
				>
					<span
						className="wpigma-alignment-mark"
						aria-hidden="true"
						style={ {
							alignItems: {
								left: 'flex-start',
								center: 'center',
								right: 'flex-end',
								justify: 'stretch',
							}[ option ],
						} }
					>
						<span />
						<span />
						<span />
					</span>
				</Button>
			) ) }
		</div>
	);
}

/* One preset-first field for CSS scalar properties. The custom editor is
 * explicit; opening it, browsing a token or changing units never writes. */
export function ValueField( {
	label,
	value,
	definition,
	tokens = [],
	units = [ 'px', 'rem', 'em', '%', 'vh', 'vw' ],
	onChange,
	allowTokens = true,
} ) {
	const metadata = PRESET_FIELDS[ definition.preset ];
	const slug = referencedSlug( value, definition.preset );
	const [ custom, setCustom ] = useState( false );
	const presetOptions =
		allowTokens && metadata
			? tokens.map( ( item ) => ( {
					label:
						( item.name || item.slug ) +
						' · ' +
						String( item[ metadata.key ] ),
					value: 'var:preset|' + definition.preset + '|' + item.slug,
				} ) )
			: [];
	const options = [
		...presetOptions,
		...choices( definition.options || [] ),
	];
	const hasChoices = options.length > 0;
	const fontPresets =
		allowTokens && definition.preset === 'font-size' && tokens.length > 0;
	const familyPresets =
		allowTokens && definition.preset === 'font-family' && tokens.length > 0;
	const showCustom = ! hasChoices || custom;
	let selected = String( value ?? '' );
	if ( slug && presetOptions.length ) {
		selected = 'var:preset|' + definition.preset + '|' + slug;
	}
	const hasSelected = options.some( ( item ) => item.value === selected );
	if ( hasChoices && selected && ! hasSelected ) {
		options.push( { value: selected, label: selected } );
	}
	const closedChoice =
		definition.kind === 'choice' &&
		! [
			'background-size',
			'background-position',
			'font-weight',
			'text-decoration',
		].includes( definition.css );
	return (
		<div className="wpigma-value-field">
			<ValueSample
				definition={ definition }
				value={ literalValue( value, definition, tokens ) }
			/>
			<VisualChoices
				definition={ definition }
				value={ value }
				label={ label }
				onChange={ ( next ) => {
					onChange( next );
					setCustom( false );
				} }
			/>
			{ fontPresets && (
				<FontPresetField
					slug={ slug }
					tokens={ tokens }
					onChange={ ( next ) => {
						onChange( next );
						setCustom( false );
					} }
				/>
			) }
			{ familyPresets && (
				<CustomSelectControl
					label={ label }
					options={ options.map( ( option ) => ( {
						key: option.value,
						name: option.label,
						style: {
							fontFamily: literalValue(
								option.value,
								definition,
								tokens
							),
						},
					} ) ) }
					value={ {
						key: selected,
						name:
							options.find(
								( option ) => option.value === selected
							)?.label || __( 'Choose…', 'wpigma' ),
					} }
					onChange={ ( { selectedItem } ) => {
						if ( selectedItem?.key ) {
							onChange( selectedItem.key );
							setCustom( false );
						}
					} }
					__next40pxDefaultSize
				/>
			) }
			{ hasChoices && ! fontPresets && ! familyPresets && (
				<SelectControl
					label={ label }
					hideLabelFromVision
					value={ selected }
					options={ [
						{
							value: '',
							label: __( 'Choose…', 'wpigma' ),
							disabled: true,
						},
						...options,
					] }
					onChange={ ( next ) => {
						if ( next && next !== selected ) {
							onChange( next );
							setCustom( false );
						}
					} }
				/>
			) }
			{ ! closedChoice && (
				<>
					{ hasChoices && (
						<Button
							variant="tertiary"
							aria-expanded={ custom }
							onClick={ () => setCustom( ! custom ) }
						>
							{ custom
								? __( 'Hide custom value', 'wpigma' )
								: __( 'Custom value…', 'wpigma' ) }
						</Button>
					) }
					{ showCustom && (
						<CustomValue
							key={ selected }
							label={ label }
							value={ literalValue( value, definition, tokens ) }
							definition={ definition }
							units={ units }
							allowTokens={ allowTokens }
							onChange={ ( next ) => {
								onChange( next );
								setCustom( false );
							} }
						/>
					) }
				</>
			) }
		</div>
	);
}

const sideKeys = [ 'top', 'right', 'bottom', 'left' ];
const cornerKeys = [ 'topLeft', 'topRight', 'bottomRight', 'bottomLeft' ];
const sideLabel = ( key ) =>
	( {
		top: __( 'Top', 'wpigma' ),
		right: __( 'Right', 'wpigma' ),
		bottom: __( 'Bottom', 'wpigma' ),
		left: __( 'Left', 'wpigma' ),
		topLeft: __( 'Top left', 'wpigma' ),
		topRight: __( 'Top right', 'wpigma' ),
		bottomRight: __( 'Bottom right', 'wpigma' ),
		bottomLeft: __( 'Bottom left', 'wpigma' ),
		horizontal: __( 'Horizontal', 'wpigma' ),
		vertical: __( 'Vertical', 'wpigma' ),
	} )[ key ];

export function BoxField( props ) {
	const [ advanced, setAdvanced ] = useState( false );
	const native = supportsNativeBox(
		props.value,
		props.definition,
		props.tokens,
		props.units
	);
	if ( ! native ) {
		return <AdvancedBoxField { ...props } />;
	}
	return (
		<div className="wpigma-value-field">
			{ advanced ? (
				<AdvancedBoxField { ...props } />
			) : (
				<>
					{ props.definition.kind === 'radius' &&
						typeof props.value === 'string' && (
							<ValueSample
								definition={ props.definition }
								value={ props.value }
							/>
						) }
					<NativeBoxField
						key={ JSON.stringify( props.value ) }
						{ ...props }
					/>
				</>
			) }
			<Button
				variant="tertiary"
				onClick={ () => setAdvanced( ! advanced ) }
			>
				{ advanced
					? __( 'Use visual control', 'wpigma' )
					: __( 'Advanced box values', 'wpigma' ) }
			</Button>
		</div>
	);
}

function AdvancedBoxField( {
	label,
	value,
	own,
	definition,
	tokens,
	units,
	onChange,
} ) {
	const object =
		!! value && typeof value === 'object' && ! Array.isArray( value );
	const [ split, setSplit ] = useState( object );
	const radius = definition.kind === 'radius';
	let keys = sideKeys;
	if ( radius ) {
		keys = cornerKeys;
	} else if ( definition.axes ) {
		keys = [ 'top', 'left' ];
	}
	let uniform = value;
	if ( object ) {
		const values = keys.map( ( key ) => value[ key ] );
		uniform = values.every( ( item ) => item === values[ 0 ] )
			? values[ 0 ]
			: undefined;
	}
	const update = ( key, next ) => {
		let current = {};
		if ( own && typeof own === 'object' && ! Array.isArray( own ) ) {
			current = { ...own };
		} else if ( typeof own === 'string' ) {
			current = Object.fromEntries(
				keys.map( ( side ) => [ side, own ] )
			);
		} else if ( typeof value === 'string' ) {
			// Explicitly splitting a scalar requires retaining its other sides.
			current = Object.fromEntries(
				keys.map( ( side ) => [ side, value ] )
			);
		}
		onChange( { ...current, [ key ]: next } );
	};
	const nameFor = ( key ) => {
		if ( definition.axes ) {
			return key === 'top'
				? __( 'Row gap', 'wpigma' )
				: __( 'Column gap', 'wpigma' );
		}
		return sideLabel( key );
	};
	const field = ( key ) => (
		<ValueField
			key={ key }
			label={ nameFor( key ) }
			value={ object ? value[ key ] : uniform }
			definition={ definition }
			tokens={ tokens }
			units={ units }
			onChange={ ( next ) => update( key, next ) }
		/>
	);
	return (
		<div className="wpigma-box-field">
			<div className="wpigma-box-modes" role="group" aria-label={ label }>
				<Button
					aria-pressed={ ! split }
					onClick={ () => setSplit( false ) }
				>
					{ __( 'Together', 'wpigma' ) }
				</Button>
				<Button
					aria-pressed={ split }
					onClick={ () => setSplit( true ) }
				>
					{ radius
						? __( 'Corners', 'wpigma' )
						: __( 'Individual', 'wpigma' ) }
				</Button>
			</div>
			{ split ? (
				<div className="wpigma-box-grid">
					{ keys.map( ( key ) => (
						<div key={ key }>
							<small>{ nameFor( key ) }</small>
							{ field( key ) }
						</div>
					) ) }
				</div>
			) : (
				<ValueField
					label={ label }
					value={ uniform }
					definition={ definition }
					tokens={ tokens }
					units={ units }
					onChange={ ( next ) => {
						if ( definition.css === 'padding' || object ) {
							const previous =
								own && typeof own === 'object' ? own : {};
							onChange( {
								...previous,
								...Object.fromEntries(
									keys.map( ( key ) => [ key, next ] )
								),
							} );
						} else {
							onChange( next );
						}
					} }
				/>
			) }
		</div>
	);
}

export function UnitsField( { value, onChange } ) {
	const selected = Array.isArray( value ) ? value : [];
	const units = [
		...new Set( [
			'px',
			'rem',
			'em',
			'%',
			'vw',
			'vh',
			'ch',
			'vmin',
			'vmax',
			...selected,
		] ),
	];
	return (
		<div className="wpigma-unit-options">
			{ units.map( ( unit ) => (
				<Button
					key={ unit }
					aria-pressed={ selected.includes( unit ) }
					onClick={ () =>
						onChange(
							selected.includes( unit )
								? selected.filter( ( item ) => item !== unit )
								: [ ...selected, unit ]
						)
					}
				>
					{ unit }
				</Button>
			) ) }
		</div>
	);
}

export function DuotoneField( props ) {
	return (
		<NativeDuotoneField
			key={ JSON.stringify( props.value ) }
			{ ...props }
		/>
	);
}

export function ImageValueField( { label, value, onChange, selectImage } ) {
	const initial = typeof value === 'string' ? value : value?.url || '';
	const [ draft, setDraft ] = useState( initial );
	const valid = /^https?:\/\//i.test( draft ) || /^\/(?!\/)/.test( draft );
	const browse = () => {
		if ( selectImage ) {
			selectImage( setDraft );
			return;
		}
		const frame = window.wp.media( {
			title: __( 'Select background image', 'wpigma' ),
			button: { text: __( 'Use image', 'wpigma' ) },
			library: { type: 'image' },
			multiple: false,
		} );
		frame.once( 'select', () => {
			const image = frame.state().get( 'selection' ).first()?.toJSON();
			if ( image?.url ) {
				setDraft( image.url );
			}
		} );
		frame.open();
	};
	return (
		<div className="wpigma-value-field">
			{ ( selectImage || window.wp?.media ) && (
				<Button variant="secondary" onClick={ browse }>
					{ __( 'Choose from media library', 'wpigma' ) }
				</Button>
			) }
			<TextControl
				label={ label }
				value={ draft }
				onChange={ setDraft }
				help={ __( 'Image URL or site-relative path.', 'wpigma' ) }
			/>
			<Button
				variant="secondary"
				disabled={ ! valid }
				onClick={ () =>
					onChange( {
						...( typeof value === 'object' ? value : {} ),
						url: draft,
					} )
				}
			>
				{ __( 'Apply image', 'wpigma' ) }
			</Button>
		</div>
	);
}

export function StructuredSettingsField( {
	label,
	kind,
	value,
	own,
	onChange,
} ) {
	const isFluid = kind === 'fluid';
	const current = value && typeof value === 'object' ? value : {};
	const update = ( key, next ) =>
		onChange( {
			...( own && typeof own === 'object' ? own : {} ),
			[ key ]: next,
		} );
	if ( kind === 'setting-choice' ) {
		const options = [
			{ label: __( 'Disabled', 'wpigma' ), value: 'false' },
			{ label: __( 'Enabled', 'wpigma' ), value: 'true' },
			{
				label: __( 'Subsequent paragraphs', 'wpigma' ),
				value: 'subsequent',
			},
		];
		return (
			<SelectControl
				label={ label }
				value={ String( value ?? '' ) }
				options={ [
					{
						label: __( 'Choose…', 'wpigma' ),
						value: '',
						disabled: true,
					},
					...options,
				] }
				onChange={ ( next ) => {
					if ( next ) {
						onChange(
							next === 'subsequent' ? next : next === 'true'
						);
					}
				} }
			/>
		);
	}
	return (
		<div className="wpigma-value-field">
			{ isFluid && (
				<ToggleControl
					label={ __( 'Enable fluid typography', 'wpigma' ) }
					checked={
						value === true ||
						!! ( value && typeof value === 'object' )
					}
					onChange={ onChange }
				/>
			) }
			{ ( ! isFluid || value ) && (
				<>
					{ isFluid ? (
						[
							'minFontSize',
							'minViewportWidth',
							'maxViewportWidth',
						].map( ( key ) => (
							<ValueField
								key={ key }
								label={
									{
										minFontSize: __(
											'Minimum font size',
											'wpigma'
										),
										minViewportWidth: __(
											'Minimum viewport',
											'wpigma'
										),
										maxViewportWidth: __(
											'Maximum viewport',
											'wpigma'
										),
									}[ key ]
								}
								definition={ dimension( 'width' ) }
								value={ current[ key ] }
								onChange={ ( next ) => update( key, next ) }
							/>
						) )
					) : (
						<>
							<SelectControl
								label={ __( 'Scale operator', 'wpigma' ) }
								value={ current.operator || '' }
								options={ [
									{
										label: __( 'Choose…', 'wpigma' ),
										value: '',
										disabled: true,
									},
									{
										label: __( 'Multiply', 'wpigma' ),
										value: '*',
									},
									{
										label: __( 'Add', 'wpigma' ),
										value: '+',
									},
								] }
								onChange={ ( next ) => {
									if ( next ) {
										update( 'operator', next );
									}
								} }
							/>
							{ [ 'increment', 'steps', 'mediumStep' ].map(
								( key ) => (
									<TextControl
										key={ key }
										type="number"
										label={
											{
												increment: __(
													'Increment',
													'wpigma'
												),
												steps: __( 'Steps', 'wpigma' ),
												mediumStep: __(
													'Middle size',
													'wpigma'
												),
											}[ key ]
										}
										value={ current[ key ] ?? '' }
										min={ 0 }
										step={ key === 'steps' ? 1 : 'any' }
										onChange={ ( next ) => {
											if (
												next !== '' &&
												Number.isFinite(
													Number( next )
												) &&
												Number( next ) >= 0
											) {
												update( key, Number( next ) );
											}
										} }
									/>
								)
							) }
							<SelectControl
								label={ __( 'Unit', 'wpigma' ) }
								value={ current.unit || '' }
								options={ [
									{
										label: __( 'Choose…', 'wpigma' ),
										value: '',
										disabled: true,
									},
									...choices( [
										'px',
										'rem',
										'em',
										'%',
										'vw',
										'vh',
									] ),
								] }
								onChange={ ( next ) => {
									if ( next ) {
										update( 'unit', next );
									}
								} }
							/>
						</>
					) }
				</>
			) }
		</div>
	);
}
