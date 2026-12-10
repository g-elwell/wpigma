import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

const paths = {
	palette: <><rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/></>,
	styles: <><path d="M5 7h14M5 12h14M5 17h14"/><circle cx="9" cy="7" r="2" fill="var(--wpigma-surface)"/><circle cx="15" cy="12" r="2" fill="var(--wpigma-surface)"/><circle cx="10" cy="17" r="2" fill="var(--wpigma-surface)"/></>,
	settings: <><circle cx="12" cy="12" r="3"/><path d="m10 4-1 2-3 1-2 3 1 2-1 2 2 3 3 1 1 2h4l1-2 3-1 2-3-1-2 1-2-2-3-3-1-1-2z"/></>,
	layers: <><path d="M4 5h16v14H4zM9 5v14"/></>,
	inspector: <><path d="M4 5h16v14H4zM15 5v14"/></>,
	plus: <path d="M12 5v14M5 12h14"/>,
	minus: <path d="M5 12h14"/>,
	swap: <path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4"/>,
	more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
};

function ChromeIcon( { name } ) {
	return <svg aria-hidden="true" focusable="false" className="wpigma-chrome-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{ paths[ name ] }</svg>;
}

export function Brand( { themeName } ) {
	return <div className="wpigma-brand"><span className="wpigma-mark" aria-hidden="true">W</span><div><strong>WPigma</strong><small>{ themeName }</small></div></div>;
}

export function DraftStatus( { dirty, saved } ) {
	return <span className={ 'wpigma-draft-label' + ( dirty ? ' is-dirty' : '' ) }>{ dirty ? __( 'Unsaved draft', 'wpigma' ) : saved ? __( 'Saved draft', 'wpigma' ) : __( 'New draft', 'wpigma' ) }</span>;
}

export function NavigationRow( { active, onClick, children } ) {
	return <Button className={ 'wpigma-nav-item' + ( active ? ' is-active' : '' ) } aria-pressed={ !! active } onClick={ onClick }>{ children }</Button>;
}

export function DesignSystemNavigation( { selection, onSelect } ) {
	const items = [ [ 'tokens', __( 'Design tokens', 'wpigma' ), 'palette' ], [ 'global-styles', __( 'Global styles', 'wpigma' ), 'styles' ], [ 'global-settings', __( 'Global settings', 'wpigma' ), 'settings' ] ];
	return <nav className="wpigma-design-system" aria-label={ __( 'Design system', 'wpigma' ) }>
		<h2 className="wpigma-navigation-heading">{ __( 'Design system', 'wpigma' ) }</h2>
		{ items.map( ( [ type, label, icon ] ) => <NavigationRow key={ type } active={ selection.type === type } onClick={ () => onSelect( { type } ) }><ChromeIcon name={ icon } />{ label }</NavigationRow> ) }
	</nav>;
}

export function InspectorHeading( { title, description } ) {
	return <div className="wpigma-inspector-heading"><h2>{ title }</h2>{ description && <small>{ description }</small> }</div>;
}

export function ShellTools( { leftCollapsed, rightCollapsed, onToggleLeft, onToggleRight } ) {
	return <div className="wpigma-shell-tools"><Button aria-pressed={ ! leftCollapsed } onClick={ onToggleLeft }><ChromeIcon name="layers" />{ __( 'Layers', 'wpigma' ) }</Button><span className="wpigma-shell-spacer" /><Button aria-pressed={ ! rightCollapsed } onClick={ onToggleRight }><ChromeIcon name="inspector" />{ __( 'Inspector', 'wpigma' ) }</Button></div>;
}

export function MobileTabs( { active, onChange } ) {
	const items = [ [ 'layers', __( 'Layers', 'wpigma' ) ], [ 'canvas', __( 'Canvas', 'wpigma' ) ], [ 'inspector', __( 'Inspector', 'wpigma' ) ] ];
	return <div className="wpigma-mobile-tabs">{ items.map( ( [ value, label ] ) => <Button key={ value } aria-pressed={ active === value } className={ active === value ? 'is-active' : '' } onClick={ () => onChange( value ) }>{ label }</Button> ) }</div>;
}

export function WorkspaceLayout( { left, canvas, inspector, handles, leftCollapsed = false, rightCollapsed = false, mobilePanel = 'canvas', panelWidths = { left: 240, right: 320 } } ) {
	return <div className={ 'wpigma-layout' + ( leftCollapsed ? ' is-left-collapsed' : '' ) + ( rightCollapsed ? ' is-right-collapsed' : '' ) } data-panel={ mobilePanel } style={ { '--left-preferred': panelWidths.left + 'px', '--right-preferred': panelWidths.right + 'px' } }>
		<aside className="wpigma-left">{ left }</aside>
		{ canvas }
		<aside className="wpigma-inspector">{ inspector }</aside>
		{ handles }
	</div>;
}

/** Shared frame chrome. Canvas retains ownership of drag and selection state. */
export function FrameHeader( { frame, onToggleRenderer, onConfigure, ...events } ) {
	const editor = frame.renderer === 'editor';
	const toggleLabel = editor ? __( 'Switch to front-end preview', 'wpigma' ) : __( 'Switch to editor preview', 'wpigma' );
	return (
		<header className="wpigma-frame-bar" { ...events }>
			<span className="wpigma-frame-name" title={ frame.name }>{ frame.name }</span>
			<span className="wpigma-frame-size">{ frame.width } × { frame.height }</span>
			<Button size="small" className="wpigma-renderer-toggle" disabled={ frame.source === 'url' } aria-label={ toggleLabel } title={ toggleLabel } onClick={ ( event ) => { event.stopPropagation(); onToggleRenderer(); } }>
				{ editor ? __( 'Editor', 'wpigma' ) : __( 'Front end', 'wpigma' ) } <ChromeIcon name="swap" />
			</Button>
			<Button size="small" label={ __( 'Edit frame', 'wpigma' ) } onClick={ onConfigure }><ChromeIcon name="more" /></Button>
		</header>
	);
}

export function CanvasToolbar( { canAdd, focus, zoom, hasSelection, onAdd, onModeChange, onZoomChange, onFit } ) {
	return (
		<div className="wpigma-floating-tools">
			<Button variant="primary" disabled={ ! canAdd } onClick={ onAdd }><ChromeIcon name="plus" /> { __( 'Add frame', 'wpigma' ) }</Button>
			<div className="wpigma-segment">
				<Button aria-pressed={ focus } className={ focus ? 'is-active' : '' } onClick={ () => onModeChange( 'focus' ) }>{ __( 'Focus', 'wpigma' ) }</Button>
				<Button aria-pressed={ ! focus } className={ ! focus ? 'is-active' : '' } onClick={ () => onModeChange( 'canvas' ) }>{ __( 'Canvas', 'wpigma' ) }</Button>
			</div>
			{ ! focus && <div className="wpigma-segment wpigma-zoom">
				<Button label={ __( 'Zoom out', 'wpigma' ) } disabled={ zoom <= 10 } onClick={ () => onZoomChange( zoom - 10 ) }><ChromeIcon name="minus" /></Button>
				<span>{ zoom }%</span>
				<Button label={ __( 'Zoom in', 'wpigma' ) } disabled={ zoom >= 100 } onClick={ () => onZoomChange( zoom + 10 ) }><ChromeIcon name="plus" /></Button>
				<Button title={ __( 'Fit all frames (Shift + 1)', 'wpigma' ) } onClick={ () => onFit( false ) }>{ __( 'Fit', 'wpigma' ) }</Button>
				<Button disabled={ ! hasSelection } title={ __( 'Fit selected frame (Shift + 2)', 'wpigma' ) } onClick={ () => onFit( true ) }>{ __( 'Fit selection', 'wpigma' ) }</Button>
			</div> }
		</div>
	);
}
