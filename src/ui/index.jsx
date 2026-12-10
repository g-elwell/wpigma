import {
	Button,
	ColorPicker,
	Modal,
	Popover,
	TextControl,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const paths = {
	palette: (
		<>
			<rect x="4" y="4" width="7" height="7" rx="1.2" />
			<rect x="13" y="4" width="7" height="7" rx="1.2" />
			<rect x="4" y="13" width="7" height="7" rx="1.2" />
			<rect x="13" y="13" width="7" height="7" rx="1.2" />
		</>
	),
	styles: (
		<>
			<path d="M5 7h14M5 12h14M5 17h14" />
			<circle cx="9" cy="7" r="2" fill="var(--wpigma-surface)" />
			<circle cx="15" cy="12" r="2" fill="var(--wpigma-surface)" />
			<circle cx="10" cy="17" r="2" fill="var(--wpigma-surface)" />
		</>
	),
	settings: (
		<>
			<circle cx="12" cy="12" r="3" />
			<path d="m10 4-1 2-3 1-2 3 1 2-1 2 2 3 3 1 1 2h4l1-2 3-1 2-3-1-2 1-2-2-3-3-1-1-2z" />
		</>
	),
	layers: (
		<>
			<path d="M4 5h16v14H4zM9 5v14" />
		</>
	),
	inspector: (
		<>
			<path d="M4 5h16v14H4zM15 5v14" />
		</>
	),
	plus: <path d="M12 5v14M5 12h14" />,
	minus: <path d="M5 12h14" />,
	swap: <path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4" />,
	chevronDown: <path d="m6 9 6 6 6-6" />,
	chevronRight: <path d="m9 6 6 6-6 6" />,
	frame: (
		<>
			<rect x="3" y="5" width="18" height="14" rx="2" />
			<path d="M3 9h18" />
		</>
	),
	block: <rect x="6" y="6" width="12" height="12" rx="2" />,
	text: <path d="M5 5h14M12 5v14M8 19h8" />,
	image: (
		<>
			<rect x="3" y="4" width="18" height="16" rx="2" />
			<circle cx="8" cy="9" r="2" />
			<path d="m3 17 5-5 4 4 4-6 5 7" />
		</>
	),
	group: (
		<>
			<rect
				x="3"
				y="3"
				width="18"
				height="18"
				rx="2"
				strokeDasharray="3 3"
			/>
			<rect x="8" y="8" width="8" height="8" rx="1" />
		</>
	),
	reset: <path d="M4 11a8 8 0 1 1 2 6M4 5v6h6" />,
	more: (
		<>
			<circle cx="5" cy="12" r="1" />
			<circle cx="12" cy="12" r="1" />
			<circle cx="19" cy="12" r="1" />
		</>
	),
};

export function ChromeIcon( { name } ) {
	return (
		<svg
			aria-hidden="true"
			focusable="false"
			className="wpigma-chrome-icon"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.6"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{ paths[ name ] }
		</svg>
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
				<small>{ themeName }</small>
			</div>
		</div>
	);
}

export function DraftStatus( { dirty, saved } ) {
	const savedLabel = saved
		? __( 'Saved draft', 'wpigma' )
		: __( 'New draft', 'wpigma' );
	return (
		<span className={ 'wpigma-draft-label' + ( dirty ? ' is-dirty' : '' ) }>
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
		[ 'tokens', __( 'Design tokens', 'wpigma' ), 'palette' ],
		[ 'global-styles', __( 'Global styles', 'wpigma' ), 'styles' ],
		[ 'global-settings', __( 'Global settings', 'wpigma' ), 'settings' ],
	];
	return (
		<nav
			className="wpigma-design-system"
			aria-label={ __( 'Design system', 'wpigma' ) }
		>
			<h2 className="wpigma-navigation-heading">
				{ __( 'Design system', 'wpigma' ) }
			</h2>
			{ items.map( ( [ type, label, icon ] ) => (
				<NavigationRow
					key={ type }
					active={ selection.type === type }
					onClick={ () => onSelect( { type } ) }
				>
					<ChromeIcon name={ icon } />
					{ label }
				</NavigationRow>
			) ) }
		</nav>
	);
}

/* Shared two-action hierarchy row. The disclosure and selection are separate
 * native buttons: expanding a frame never changes the selected style target. */
export function LayerRow( {
	active,
	expanded,
	onToggle,
	onSelect,
	name,
	icon = 'block',
	kind = 'block',
	containsSelection = false,
} ) {
	const isFrame = kind === 'frame';
	const collapseLabel = isFrame
		? __( 'Collapse frame', 'wpigma' )
		: __( 'Collapse block', 'wpigma' );
	const expandLabel = isFrame
		? __( 'Expand frame', 'wpigma' )
		: __( 'Expand block', 'wpigma' );
	return (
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
					label={ expanded ? collapseLabel : expandLabel }
					aria-expanded={ expanded }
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
				onClick={ onSelect }
				title={ name }
			>
				<ChromeIcon name={ icon } />
				<span className="wpigma-layer-label">{ name }</span>
			</Button>
		</div>
	);
}

export function FrameSection( { count, canAdd, onAdd, children } ) {
	return (
		<section
			className="wpigma-frame-navigator"
			aria-label={ __( 'Frames', 'wpigma' ) }
		>
			<div className="wpigma-section-row">
				<h2 className="wpigma-navigation-heading">
					{ __( 'Frames', 'wpigma' ) }{ ' ' }
					{ Number.isInteger( count ) && (
						<span className="wpigma-section-count">{ count }</span>
					) }
				</h2>
				<Button
					className="wpigma-add-frame"
					variant="tertiary"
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

export function InspectorHeading( { title, description } ) {
	return (
		<div className="wpigma-inspector-heading">
			<h2>{ title }</h2>
			{ description && <small>{ description }</small> }
		</div>
	);
}

export function ShellTools( {
	leftCollapsed,
	rightCollapsed,
	onToggleLeft,
	onToggleRight,
} ) {
	return (
		<div className="wpigma-shell-tools">
			<Button aria-pressed={ ! leftCollapsed } onClick={ onToggleLeft }>
				<ChromeIcon name="layers" />
				{ __( 'Layers', 'wpigma' ) }
			</Button>
			<span className="wpigma-shell-spacer" />
			<Button aria-pressed={ ! rightCollapsed } onClick={ onToggleRight }>
				<ChromeIcon name="inspector" />
				{ __( 'Inspector', 'wpigma' ) }
			</Button>
		</div>
	);
}

export function MobileTabs( { active, onChange } ) {
	const items = [
		[ 'layers', __( 'Layers', 'wpigma' ) ],
		[ 'canvas', __( 'Canvas', 'wpigma' ) ],
		[ 'inspector', __( 'Inspector', 'wpigma' ) ],
	];
	return (
		<div className="wpigma-mobile-tabs">
			{ items.map( ( [ value, label ] ) => (
				<Button
					key={ value }
					aria-pressed={ active === value }
					className={ active === value ? 'is-active' : '' }
					onClick={ () => onChange( value ) }
				>
					{ label }
				</Button>
			) ) }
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
	panelWidths = { left: 240, right: 320 },
} ) {
	return (
		<div
			className={
				'wpigma-layout' +
				( leftCollapsed ? ' is-left-collapsed' : '' ) +
				( rightCollapsed ? ' is-right-collapsed' : '' )
			}
			data-panel={ mobilePanel }
			style={ {
				'--left-preferred': panelWidths.left + 'px',
				'--right-preferred': panelWidths.right + 'px',
			} }
		>
			<aside className="wpigma-left">{ left }</aside>
			{ canvas }
			<aside className="wpigma-inspector">{ inspector }</aside>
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
				<span style={ { backgroundColor: colour } } />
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
	const [ mode, setMode ] = useState(
		allowTokens && tokens.length && ( slug || ! value )
			? 'tokens'
			: 'custom'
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
			{ allowTokens && (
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
			{ mode === 'tokens' && (
				<>
					<TextControl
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
			{ mode === 'custom' && (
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
