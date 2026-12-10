import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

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
	const items = [ [ 'tokens', __( 'Design tokens', 'wpigma' ) ], [ 'global-styles', __( 'Global styles', 'wpigma' ) ], [ 'global-settings', __( 'Global settings', 'wpigma' ) ] ];
	return <nav className="wpigma-design-system" aria-label={ __( 'Design system', 'wpigma' ) }>
		<h2 className="wpigma-navigation-heading">{ __( 'Design system', 'wpigma' ) }</h2>
		{ items.map( ( [ type, label ] ) => <NavigationRow key={ type } active={ selection.type === type } onClick={ () => onSelect( { type } ) }>{ label }</NavigationRow> ) }
	</nav>;
}

export function InspectorHeading( { title, description } ) {
	return <div className="wpigma-inspector-heading"><h2>{ title }</h2>{ description && <small>{ description }</small> }</div>;
}

export function ShellTools( { leftCollapsed, rightCollapsed, onToggleLeft, onToggleRight } ) {
	return <div className="wpigma-shell-tools"><Button aria-pressed={ ! leftCollapsed } onClick={ onToggleLeft }>{ __( 'Layers', 'wpigma' ) }</Button><span className="wpigma-shell-spacer" /><Button aria-pressed={ ! rightCollapsed } onClick={ onToggleRight }>{ __( 'Inspector', 'wpigma' ) }</Button></div>;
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
