import { useState } from '@wordpress/element';
import { Button } from '@wordpress/components';
import Inspector from '../src/inspector';
import { editDocument } from '../src/document';
import { Brand, DraftStatus, DesignSystemNavigation, InspectorHeading, NavigationRow, ShellTools, MobileTabs, WorkspaceLayout } from '../src/ui';

export default { title: 'Patterns/Workspace' };

const base = { version: 3, settings: { color: { palette: { theme: [ { slug: 'ink', name: 'Ink', color: '#20252c' }, { slug: 'paper', name: 'Paper', color: '#faf8f1' }, { slug: 'moss', name: 'Moss', color: '#44644a' }, { slug: 'clay', name: 'Clay', color: '#bd7757' }, { slug: 'sky', name: 'Sky', color: '#b3ceda' }, { slug: 'sand', name: 'Sand', color: '#dec9a3' } ] } }, typography: { fontSizes: { theme: [ { slug: 'small', name: 'Small', size: '14px' }, { slug: 'large', name: 'Large', size: '32px' } ] } } }, styles: { typography: { fontSize: '16px', lineHeight: '1.6' }, color: { text: '#20252c', background: '#fff' } } };
const initial = { version: 3, settings: {}, styles: {} };

function TokenInspector( { mode = 'tokens' } ) {
	const [ document, setDocument ] = useState( initial );
	return <><InspectorHeading title={ mode === 'tokens' ? 'Design tokens' : 'Global styles' } description="Active theme" /><Inspector mode={ mode } target={ [] } document={ document } base={ base } effective={ base } onChange={ ( path, next ) => setDocument( ( previous ) => editDocument( previous, path, next ) ) } /></>;
}

function Navigation( { selection, onSelect } ) {
	return <><DesignSystemNavigation selection={ selection } onSelect={ onSelect } /><div className="wpigma-frame-navigator"><div className="wpigma-section-row"><h2 className="wpigma-navigation-heading">Frames</h2><Button className="wpigma-add-frame" disabled>Add frame</Button></div>{ [ 'Home · desktop', 'Home · mobile', 'Typography' ].map( ( name ) => <NavigationRow key={ name } active={ selection.type === name } onClick={ () => onSelect( { type: name } ) }>{ name }</NavigationRow> ) }</div></>;
}

export const NavigationPanel = { render: function Render() {
	const [ selection, setSelection ] = useState( { type: 'tokens' } );
	return <div className="wpigma-story-demo"><div className="wpigma-story-panel"><Navigation selection={ selection } onSelect={ setSelection } /></div></div>;
} };
export const DesignTokens = { render: () => <div className="wpigma-story-demo"><div className="wpigma-story-panel wpigma-inspector"><TokenInspector /></div></div> };
export const Properties = { render: () => <div className="wpigma-story-demo"><div className="wpigma-story-panel wpigma-inspector"><TokenInspector mode="styles" /></div></div> };

function CanvasFixture( { selection, onSelect } ) {
	return <div className="wpigma-canvas"><div className="wpigma-stage is-canvas"><div className="wpigma-board">{ [ { name: 'Home · desktop', left: 40, width: 480, height: 385 }, { name: 'Home · mobile', left: 555, width: 210, height: 450 } ].map( ( frame ) => <div key={ frame.name } className={ 'wpigma-preview-card' + ( selection.type === frame.name ? ' is-selected' : '' ) } style={ { top: 40, left: frame.left, width: frame.width } }><div className="wpigma-frame-bar"><Button className="wpigma-frame-name" onClick={ () => onSelect( { type: frame.name } ) }>{ frame.name }</Button><span>{ frame.width } × { frame.height }</span></div><div className="wpigma-frame-viewport" style={ { height: frame.height } }><div className="wpigma-story-page" style={ { background: '#faf8f1', color: '#20252c' } }><span>Field notes / Issue 01</span><h2>Make room for what matters.</h2><p>Thoughtful spaces, good materials and everyday rituals.</p><div style={ { height: 150, background: '#44644a', marginTop: 24 } } /></div></div></div> ) }</div></div><div className="wpigma-floating-tools"><Button disabled>Canvas</Button><Button disabled>Fit</Button><Button disabled>100%</Button></div><div className="wpigma-canvas-footer">2 frames · Visual fixture, not live WordPress rendering</div></div>;
}

function WorkspaceDemo() {
	const [ selection, setSelection ] = useState( { type: 'tokens' } );
	const [ leftCollapsed, setLeft ] = useState( false );
	const [ rightCollapsed, setRight ] = useState( false );
	const [ mobile, setMobile ] = useState( 'canvas' );
	const choose = ( next ) => { setSelection( next ); setRight( false ); setMobile( 'inspector' ); };
	return <div className="wpigma-app wpigma-story-layout"><header className="wpigma-header"><Brand themeName="Twenty Twenty-Five" /><strong>Editorial refresh</strong><DraftStatus saved /><div className="wpigma-header-actions"><Button disabled>Undo</Button><Button variant="secondary" disabled>Save draft</Button><Button variant="primary" disabled>Publish</Button></div></header><ShellTools leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } onToggleLeft={ () => setLeft( ! leftCollapsed ) } onToggleRight={ () => setRight( ! rightCollapsed ) } /><MobileTabs active={ mobile } onChange={ setMobile } /><WorkspaceLayout leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } mobilePanel={ mobile } left={ <Navigation selection={ selection } onSelect={ choose } /> } canvas={ <CanvasFixture selection={ selection } onSelect={ choose } /> } inspector={ selection.type === 'tokens' || selection.type === 'global-styles' ? <TokenInspector key={ selection.type } mode={ selection.type === 'tokens' ? 'tokens' : 'styles' } /> : <InspectorHeading title={ selection.type === 'global-settings' ? 'Global settings' : selection.type } description="Preview fixture" /> } /></div>;
}
export const Desktop = { render: () => <WorkspaceDemo /> };
export const Mobile = { render: () => <WorkspaceDemo /> };
