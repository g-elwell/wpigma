import { useEffect, useState } from '@wordpress/element';
import { Button, Modal } from '@wordpress/components';
import Inspector from '../src/inspector';
import { editDocument } from '../src/document';
import { DesignHeader, PublicationDialog, DesignSystemNavigation, InspectorHeading, InspectorTabs, NavigationRow, LayerRow, FrameSection, SidebarToggles, MobileTabs, WorkspaceLayout, FrameHeader, CanvasToolbar } from '../src/ui';

export default { title: 'Workspace/Reference layouts', id: 'patterns-workspace' };

const base = { version: 3, settings: { color: { palette: { theme: [ { slug: 'ink', name: 'Ink', color: '#20252c' }, { slug: 'paper', name: 'Paper', color: '#faf8f1' }, { slug: 'moss', name: 'Moss', color: '#44644a' }, { slug: 'clay', name: 'Clay', color: '#bd7757' }, { slug: 'sky', name: 'Sky', color: '#b3ceda' }, { slug: 'sand', name: 'Sand', color: '#dec9a3' } ] } }, typography: { fontSizes: { theme: [ { slug: 'small', name: 'Small', size: '14px' }, { slug: 'large', name: 'Large', size: '32px' } ] } } }, styles: { typography: { fontSize: '16px', lineHeight: '1.6' }, color: { text: '#20252c', background: '#fff' } } };
const initial = { version: 3, settings: {}, styles: {} };

function TokenInspector( { mode = 'tokens', selectionTitle, target = [], onModeChange, panelExpansion, setPanelExpansion } ) {
	const [ document, setDocument ] = useState( initial );
	return <><InspectorHeading title={ selectionTitle || ( mode === 'tokens' ? 'Tokens' : 'Global' ) } description={ selectionTitle ? 'Applies to matching blocks site-wide' : 'Active theme' } />{ onModeChange && mode !== 'tokens' && <InspectorTabs mode={ mode } onChange={ onModeChange } /> }<Inspector key={ mode } panelExpansion={ panelExpansion } setPanelExpansion={ setPanelExpansion } mode={ mode } target={ target } document={ document } base={ base } effective={ base } onChange={ ( path, next ) => setDocument( ( previous ) => editDocument( previous, path, next ) ) } /></>;
}

const fixtureLayers = [
	{ name: 'Home · desktop', children: [ { name: 'Header', icon: 'group', children: [ { name: 'Site title', icon: 'text' }, { name: 'Navigation', icon: 'block' } ] }, { name: 'Hero', icon: 'group', children: [ { name: 'Heading', icon: 'text' }, { name: 'Paragraph', icon: 'text' }, { name: 'Cover image', icon: 'image' } ] }, { name: 'Footer', icon: 'group' } ] },
	{ name: 'Home · mobile', children: [ { name: 'Header', icon: 'group' }, { name: 'Hero', icon: 'group' } ] },
];

function FixtureLayer( { item, selection, onSelect, parent = '', frame = false, depth = 0, activeFrame, expansion, onToggle } ) {
	const id = parent ? parent + '/' + item.name : item.name;
	const expanded = !! expansion[ id ];
	const hasChildren = !! item.children?.length;
	return <div className={ frame ? 'wpigma-frame-layer' : undefined }><LayerRow kind={ frame ? 'frame' : 'block' } icon={ frame ? 'frame' : item.icon } name={ item.name } active={ selection.type === id } activePreview={ frame && id === activeFrame } containsSelection={ selection.type.startsWith( id + '/' ) } expanded={ expanded } onToggle={ hasChildren ? () => onToggle( id ) : undefined } onSelect={ () => onSelect( { type: id } ) } />{ hasChildren && expanded && <ul className="wpigma-layer-tree">{ item.children.map( ( child ) => <li key={ child.name }><FixtureLayer item={ child } parent={ id } depth={ depth + 1 } expansion={ expansion } onToggle={ onToggle } selection={ selection } onSelect={ onSelect } /></li> ) }</ul> }</div>;
}

function Navigation( { selection, onSelect, activeFrame = fixtureLayers[ 0 ].name } ) {
	const [ expansion, setExpansion ] = useState( {} );
	useEffect( () => {
		const segments = selection.type.split( '/' );
		if ( segments.length > 1 ) {
			setExpansion( ( current ) => ( { ...current, ...Object.fromEntries( segments.slice( 0, -1 ).map( ( _, i ) => [ segments.slice( 0, i + 1 ).join( '/' ), true ] ) ) } ) );
		}
	}, [ selection.type ] );
	const toggle = ( id ) => setExpansion( ( current ) => ( { ...current, [ id ]: ! current[ id ] } ) );
	return <><DesignSystemNavigation selection={ selection } onSelect={ onSelect } /><FrameSection count={ fixtureLayers.length } canAdd={ false }>{ fixtureLayers.map( ( item ) => <FixtureLayer key={ item.name } item={ item } frame expansion={ expansion } onToggle={ toggle } activeFrame={ activeFrame } selection={ selection } onSelect={ onSelect } /> ) }</FrameSection></>;
}

export const NavigationPanel = { render: function Render() {
	const [ selection, setSelection ] = useState( { type: 'tokens' } );
	return <div className="wpigma-story-demo"><div className="wpigma-story-panel wpigma-left"><Navigation selection={ selection } onSelect={ setSelection } /></div></div>;
} };
export const DesignTokens = { render: () => <div className="wpigma-story-demo"><div className="wpigma-story-panel wpigma-inspector"><TokenInspector /></div></div> };
export const Properties = { render: function Render() { const [ mode, setMode ] = useState( 'styles' ); return <div className="wpigma-story-demo"><div className="wpigma-story-panel wpigma-inspector"><TokenInspector mode={ mode } onModeChange={ setMode } /></div></div>; } };

const fixtureFrames = [
	{ name: 'Home · desktop', left: 40, width: 480, height: 385, renderer: 'editor', source: 'blocks' },
	{ name: 'Home · mobile', left: 555, width: 210, height: 450, renderer: 'frontend', source: 'blocks' },
];

function CanvasFixture( { selection, onSelect, initialZoom = 100 } ) {
	const [ frames, setFrames ] = useState( fixtureFrames );
	const [ zoom, setZoom ] = useState( initialZoom );
	const [ mode, setMode ] = useState( 'canvas' );
	const [ editing, setEditing ] = useState( null );
	const selected = frames.find( ( frame ) => frame.name === selection.type ) || frames[ 0 ];
	const scale = zoom / 100;
	return (
		<div className="wpigma-canvas">
			<div className={ 'wpigma-stage is-' + mode }>
				<div className="wpigma-board">
					{ ( mode === 'focus' ? [ selected ] : frames ).map( ( frame ) => (
						<article key={ frame.name } className={ 'wpigma-preview-card' + ( ( selection.type === frame.name || selection.type.startsWith( frame.name + '/' ) ) ? ' is-selected' : '' ) } style={ { top: 40, left: ( mode === 'focus' ? 40 : frame.left ) * scale, width: frame.width * scale } }>
							<FrameHeader frame={ frame } onPointerDown={ ( event ) => { if ( ! event.target.closest( 'button' ) ) { onSelect( { type: frame.name } ); } } } onConfigure={ () => setEditing( frame.name ) } onToggleRenderer={ () => setFrames( ( current ) => current.map( ( item ) => item.name === frame.name ? { ...item, renderer: item.renderer === 'editor' ? 'frontend' : 'editor' } : item ) ) } />
							<div className="wpigma-frame-viewport" style={ { height: frame.height * scale } } onClick={ () => onSelect( { type: frame.name } ) }>
								<div className="wpigma-story-page" style={ { width: frame.width, height: frame.height, transform: 'scale(' + scale + ')', transformOrigin: 'top left', background: '#faf8f1', color: '#20252c' } }>
									<span>Field notes / Issue 01</span><h2 onClick={ ( event ) => { if ( frame.name === fixtureFrames[ 0 ].name ) { event.stopPropagation(); onSelect( { type: frame.name + '/Hero/Heading' } ); } } }>Make room for what matters.</h2><p>Thoughtful spaces, good materials and everyday rituals.</p><div style={ { height: 150, background: '#44644a', marginTop: 24 } } />
								</div>
							</div>
						</article>
					) ) }
				</div>
			</div>
			<CanvasToolbar canAdd={ false } focus={ mode === 'focus' } zoom={ zoom } hasSelection={ !! frames.find( ( frame ) => frame.name === selection.type ) } onModeChange={ setMode } onZoomChange={ setZoom } onFit={ ( onlySelection ) => setZoom( onlySelection ? 100 : 60 ) } />
			<div className="wpigma-canvas-footer">{ frames.length } frames · Visual fixture, not live WordPress rendering</div>
			{ editing && <Modal title="Edit frame" onRequestClose={ () => setEditing( null ) }><p>{ editing }</p><p>Frame source and dimensions are managed by WordPress in the application.</p><Button variant="primary" onClick={ () => setEditing( null ) }>Close</Button></Modal> }
		</div>
	);
}

export const CanvasTools = { render: function Render() {
	const [ selection, setSelection ] = useState( { type: 'Home · desktop' } );
	return <div className="wpigma-app wpigma-story-layout"><CanvasFixture selection={ selection } onSelect={ setSelection } /></div>;
} };

function WorkspaceDemo( { initialSelection = 'tokens', initialZoom = 80 } ) {
	const [ selection, setSelection ] = useState( { type: initialSelection } );
	const [ blockTab, setBlockTab ] = useState( 'styles' );
	const [ panelExpansion, setPanelExpansion ] = useState( {} );
	const [ activeFrame, setActiveFrame ] = useState( fixtureLayers[ 0 ].name );
	const [ leftCollapsed, setLeft ] = useState( false );
	const [ rightCollapsed, setRight ] = useState( false );
	const [ mobile, setMobile ] = useState( 'canvas' );
	const [ live, setLive ] = useState( { id: 1, name: 'Editorial design', status: 'live' } );
	const [ draft, setDraft ] = useState( { id: 2, name: 'Editorial refresh', status: 'draft' } );
	const [ designId, setDesignId ] = useState( 2 );
	const [ publication, setPublication ] = useState( false );
	const design = designId === live.id ? live : draft;
	const choose = ( next ) => { const frame = fixtureLayers.find( ( item ) => next.type === item.name || next.type.startsWith( item.name + '/' ) ); if ( frame ) { setActiveFrame( frame.name ); } if ( next.type !== selection.type ) { setBlockTab( 'styles' ); } setSelection( next ); setRight( false ); setMobile( 'inspector' ); };
	return <div className="wpigma-app wpigma-story-layout"><DesignHeader themeName="Twenty Twenty-Five" design={ design } live={ live } drafts={ [ draft ] } sidebars={ <SidebarToggles leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } onToggleLeft={ () => setLeft( ! leftCollapsed ) } onToggleRight={ () => setRight( ! rightCollapsed ) } /> } onSwitch={ ( id ) => setDesignId( Number( id ) ) } onRename={ ( name ) => designId === live.id ? setLive( { ...live, name } ) : setDraft( { ...draft, name } ) } onPublish={ () => setPublication( true ) } />{ publication && <PublicationDialog design={ design } live={ live } onClose={ () => setPublication( false ) } onPublish={ () => { setLive( { ...draft, status: 'live' } ); setDraft( { ...live, status: 'draft' } ); setPublication( false ); } } /> }<MobileTabs active={ mobile } onChange={ setMobile } /><WorkspaceLayout leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } mobilePanel={ mobile } left={ <Navigation selection={ selection } onSelect={ choose } activeFrame={ activeFrame } /> } canvas={ <CanvasFixture selection={ selection } onSelect={ choose } initialZoom={ initialZoom } /> } inspector={ selection.type === 'tokens' || selection.type === 'global-styles' || selection.type === 'global-settings' || selection.type.includes( '/' ) ? <TokenInspector key={ selection.type.startsWith( 'global-' ) ? 'global' : selection.type } panelExpansion={ panelExpansion } setPanelExpansion={ setPanelExpansion } onModeChange={ selection.type.includes( '/' ) ? setBlockTab : ( next ) => choose( { type: 'global-' + next } ) } mode={ selection.type === 'tokens' ? 'tokens' : selection.type === 'global-settings' ? 'settings' : selection.type.includes( '/' ) ? blockTab : 'styles' } selectionTitle={ selection.type.includes( '/' ) ? selection.type.split( '/' ).at( -1 ) : undefined } target={ selection.type.includes( '/' ) ? [ 'blocks', selection.type.endsWith( '/Heading' ) ? 'core/heading' : 'core/group' ] : [] } /> : <InspectorHeading title={ selection.type } description="Preview fixture" /> } /></div>;
}
export const Desktop = { render: () => <WorkspaceDemo /> };
export const Mobile = { render: () => <WorkspaceDemo /> };


export const StudioProperties = { render: () => <WorkspaceDemo initialSelection="global-styles" /> };

export const GlobalSettings = { render: () => <WorkspaceDemo initialSelection="global-settings" /> };
