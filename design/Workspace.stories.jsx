import { useEffect, useRef, useState } from '@wordpress/element';
import Inspector from '../src/inspector';
import StyleTargetNavigation from '../src/style-target-navigation';
import { SpecimenLayout } from '../src/isolate';
import { editDocument } from '../src/document';
import { FrameSettings } from '../src/ui/frame-settings';
import { fitViewport } from '../src/canvas-view';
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
	{ name: 'Home · mobile', children: [] },
];

function FixtureLayer( { item, selection, onSelect, parent = '', frame = false, expansion, onToggle } ) {
	const id = parent ? parent + '/' + item.name : item.name;
	const expanded = !! expansion[ id ];
	const hasChildren = !! item.children?.length;
	return <LayerRow kind={ frame ? 'frame' : 'block' } icon={ frame ? 'frame' : item.icon } name={ item.name } active={ selection.type === id } containsSelection={ selection.type.startsWith( id + '/' ) && ( ! expanded || ! hasChildren ) } expanded={ expanded } onToggle={ hasChildren ? () => onToggle( id ) : undefined } onSelect={ () => onSelect( { type: id } ) }>{ hasChildren && expanded && item.children.map( ( child ) => <FixtureLayer key={ child.name } item={ child } parent={ id } expansion={ expansion } onToggle={ onToggle } selection={ selection } onSelect={ onSelect } /> ) }</LayerRow>;
}

function Navigation( { selection, onSelect } ) {
	const [ expansion, setExpansion ] = useState( {} );
	const toggle = ( id ) => setExpansion( ( current ) => ( { ...current, [ id ]: ! current[ id ] } ) );
	return <><DesignSystemNavigation selection={ selection } onSelect={ onSelect } /><FrameSection canAdd={ false }><ul className="pigment-frame-list">{ fixtureLayers.map( ( item ) => <FixtureLayer key={ item.name } item={ item } frame expansion={ expansion } onToggle={ toggle } selection={ selection } onSelect={ onSelect } /> ) }</ul></FrameSection></>;
}

export const NavigationPanel = { render: function Render() {
	const [ selection, setSelection ] = useState( { type: 'tokens' } );
	return <div className="pigment-story-demo"><div className="pigment-story-panel pigment-left"><Navigation selection={ selection } onSelect={ setSelection } /></div></div>;
} };
export const DesignTokens = { render: () => <div className="pigment-story-demo"><div className="pigment-story-panel pigment-inspector"><TokenInspector /></div></div> };
export const Properties = { render: function Render() { const [ mode, setMode ] = useState( 'styles' ); return <div className="pigment-story-demo"><div className="pigment-story-panel pigment-inspector"><TokenInspector mode={ mode } onModeChange={ setMode } /></div></div>; } };

const fixtureFrames = [
	{ name: 'Home · desktop', x: 40, y: 40, width: 480, height: 385, renderer: 'editor', source: 'style-book', heightMode: 'auto' },
	{ name: 'Home · mobile', x: 555, y: 40, width: 240, height: 450, renderer: 'frontend', source: 'url', heightMode: 'fixed', url: 'https://example.test/' },
];

function CanvasFixture( { selection, onSelect, initialZoom = 100 } ) {
	const [ frames, setFrames ] = useState( fixtureFrames );
	const [ zoom, setZoom ] = useState( initialZoom );
	const [ mode, setMode ] = useState( 'focus' );
	const [ editing, setEditing ] = useState( null );
	const stage = useRef();
	const [ stageWidth, setStageWidth ] = useState( 700 );
	useEffect( () => {
		const observer = new ResizeObserver( ( [ entry ] ) => setStageWidth( entry.contentRect.width ) );
		observer.observe( stage.current );
		return () => observer.disconnect();
	}, [] );
	const selected = frames.find( ( frame ) => frame.name === selection.type || selection.type.startsWith( frame.name + '/' ) ) || frames[ 0 ];
	const frameIndex = frames.indexOf( selected );
	const scale = mode === 'focus' ? Math.min( 1, Math.max( 0.1, ( stageWidth - 32 ) / selected.width ) ) : zoom / 100;
	return (
		<div className="pigment-canvas">
			<div ref={ stage } className={ 'pigment-stage is-' + mode }>
				<div className="pigment-board">
					{ ( mode === 'focus' ? [ selected ] : frames ).map( ( frame ) => (
						<article key={ frame.name } className={ 'pigment-preview-card' + ( ( selection.type === frame.name || selection.type.startsWith( frame.name + '/' ) ) ? ' is-selected' : '' ) } style={ { ...( mode === 'focus' ? {} : { top: frame.y * scale, left: frame.x * scale } ), width: frame.width * scale } }>
							<FrameHeader frame={ frame } onPointerDown={ ( event ) => { if ( ! event.target.closest( 'button' ) ) { onSelect( { type: frame.name } ); } } } onConfigure={ () => setEditing( frame.name ) } />
							<div className="pigment-frame-viewport" style={ { height: frame.height * scale } } onClick={ () => onSelect( { type: frame.name } ) }>
								<div className="pigment-story-page" style={ { width: frame.width, height: frame.height, transform: 'scale(' + scale + ')', transformOrigin: 'top left', background: '#faf8f1', color: '#20252c' } }>
									<span>Field notes / Issue 01</span><h2 onClick={ ( event ) => { if ( frame.name === fixtureFrames[ 0 ].name ) { event.stopPropagation(); onSelect( { type: frame.name + '/Hero/Heading' } ); } } }>Make room for what matters.</h2><p>Thoughtful spaces, good materials and everyday rituals.</p><div style={ { height: 150, background: '#44644a', marginTop: 24 } } />
								</div>
							</div>
						</article>
					) ) }
				</div>
			</div>
			<CanvasToolbar canAdd={ false } focus={ mode === 'focus' } frameIndex={ frameIndex } frameCount={ frames.length } onCycleFrame={ ( direction ) => { onSelect( { type: frames[ ( frameIndex + direction + frames.length ) % frames.length ].name } ); stage.current.scrollTo( 0, 0 ); } } zoom={ zoom } hasSelection={ !! frames.find( ( frame ) => frame.name === selection.type ) } onModeChange={ setMode } onZoomChange={ setZoom } onFit={ ( onlySelection ) => { setMode( 'canvas' ); setZoom( fitViewport( onlySelection ? [ selected ] : frames, stage.current ) ); } } />
			{ editing && <FrameSettings frame={ frames.find( ( frame ) => frame.name === editing ) } data={ { posts: [], templates: [], parts: [], patterns: [] } } blockTypes={ [] } home="https://example.test/" onClose={ () => setEditing( null ) } onApply={ ( next ) => { setFrames( ( current ) => current.map( ( frame ) => frame.name === editing ? next : frame ) ); setEditing( null ); } } /> }
		</div>
	);
}

export const CanvasTools = { render: function Render() {
	const [ selection, setSelection ] = useState( { type: 'Home · desktop' } );
	return <div className="pigment-app pigment-story-layout"><CanvasFixture selection={ selection } onSelect={ setSelection } /></div>;
} };

function WorkspaceDemo( { initialSelection = 'tokens', initialZoom = 80 } ) {
	const [ selection, setSelection ] = useState( { type: initialSelection } );
	const [ blockTab, setBlockTab ] = useState( 'styles' );
	const [ panelExpansion, setPanelExpansion ] = useState( {} );
	const [ leftCollapsed, setLeft ] = useState( false );
	const [ rightCollapsed, setRight ] = useState( false );
	const [ mobile, setMobile ] = useState( 'canvas' );
	const [ live, setLive ] = useState( { id: 1, name: 'Editorial design', status: 'live' } );
	const [ draft, setDraft ] = useState( { id: 2, name: 'Editorial refresh', status: 'draft' } );
	const [ designId, setDesignId ] = useState( 2 );
	const [ newDesign, setNewDesign ] = useState( null );
	const [ publication, setPublication ] = useState( false );
	const design = designId === 0 ? newDesign : designId === live.id ? live : draft;
	const newFrom = ( name ) => { setNewDesign( { id: 0, name, status: 'draft' } ); setDesignId( 0 ); };
	const choose = ( next, revealInspector = true ) => { if ( next.type !== selection.type ) { setBlockTab( 'styles' ); } setSelection( next ); if ( revealInspector ) { setRight( false ); setMobile( 'inspector' ); } };
	return <div className="pigment-app pigment-story-layout"><DesignHeader themeName="Twenty Twenty-Five" design={ design } live={ live } drafts={ [ draft ] } sidebars={ <SidebarToggles leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } onToggleLeft={ () => setLeft( ! leftCollapsed ) } onToggleRight={ () => setRight( ! rightCollapsed ) } /> } onSwitch={ ( id ) => setDesignId( Number( id ) ) } onRename={ ( name ) => designId === 0 ? setNewDesign( { ...newDesign, name } ) : designId === live.id ? setLive( { ...live, name } ) : setDraft( { ...draft, name } ) } onNew={ () => newFrom( 'Untitled design' ) } onDuplicate={ () => newFrom( design.name + ' copy' ) } onPublish={ () => setPublication( true ) } />{ publication && <PublicationDialog design={ design } live={ live } onClose={ () => setPublication( false ) } onPublish={ () => { setLive( { ...draft, status: 'live' } ); setDraft( { ...live, status: 'draft' } ); setPublication( false ); } } /> }<MobileTabs active={ mobile } onChange={ setMobile } /><WorkspaceLayout leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } mobilePanel={ mobile } onMobilePanelChange={ setMobile } left={ <Navigation selection={ selection } onSelect={ ( next ) => choose( next, ! fixtureFrames.some( ( frame ) => next.type === frame.name || next.type.startsWith( frame.name + '/' ) ) ) } /> } canvas={ <CanvasFixture selection={ selection } onSelect={ ( next ) => choose( next, false ) } initialZoom={ initialZoom } /> } inspector={ selection.type === 'tokens' || selection.type === 'global-styles' || selection.type === 'global-settings' || selection.type.includes( '/' ) ? <TokenInspector key={ selection.type.startsWith( 'global-' ) ? 'global' : selection.type } panelExpansion={ panelExpansion } setPanelExpansion={ setPanelExpansion } onModeChange={ selection.type.includes( '/' ) ? setBlockTab : ( next ) => choose( { type: 'global-' + next } ) } mode={ selection.type === 'tokens' ? 'tokens' : selection.type === 'global-settings' ? 'settings' : selection.type.includes( '/' ) ? blockTab : 'styles' } selectionTitle={ selection.type.includes( '/' ) ? selection.type.split( '/' ).at( -1 ) : undefined } target={ selection.type.includes( '/' ) ? [ 'blocks', selection.type.endsWith( '/Heading' ) ? 'core/heading' : 'core/group' ] : [] } /> : <InspectorHeading title={ selection.type } description="Preview fixture" /> } /></div>;
}
export const Desktop = { render: () => <WorkspaceDemo /> };
export const Mobile = { render: () => <WorkspaceDemo /> };


export const StudioProperties = { render: () => <WorkspaceDemo initialSelection="global-styles" /> };

export const GlobalSettings = { render: () => <WorkspaceDemo initialSelection="global-settings" /> };

export const IsolateTools = { render: function Render() {
	const [ mode, setMode ] = useState( 'isolate' );
	const [ selection, setSelection ] = useState( { type: 'style-target', target: [ 'elements', 'button' ] } );
	const [ added, setAdded ] = useState( 0 );
	const target = selection.target;
	const element = target[ target.indexOf( 'elements' ) + 1 ];
	const groups = [ { title: element === 'link' ? 'Link' : 'Button', items: [ '', ':hover', ':focus' ].map( ( state ) => ( { label: state ? state.slice( 1 ) : 'Default', target: [ ...target.filter( ( part ) => ! part.startsWith( ':' ) ), ...( state ? [ state ] : [] ) ], state, blocks: [ {} ] } ) ) } ];
	return <div className="pigment-app pigment-story-layout"><WorkspaceLayout left={ <StyleTargetNavigation blocks={ [ { name: 'core/button', title: 'Button', styles: [ { name: 'outline' } ] }, { name: 'core/paragraph', title: 'Paragraph' } ] } schema={ { elements: [ 'button', 'link', 'heading', 'h2' ] } } base={ base } document={ initial } selection={ selection } onSelect={ setSelection } /> } canvas={ <div className="pigment-canvas"><div className={ 'pigment-stage is-' + mode }>{ mode === 'isolate' ? <SpecimenLayout groups={ groups } target={ target } onSelect={ ( next ) => setSelection( { type: 'style-target', target: next } ) } renderPreview={ ( item ) => <div style={ { padding: 24, background: '#faf8f1', color: '#20252c' } }><span style={ { display: 'inline-block', padding: 8, border: item.state === ':focus' ? '3px solid #44644a' : '1px solid #20252c', background: item.state === ':hover' ? '#44644a' : '#faf8f1', color: item.state === ':hover' ? '#fff' : '#20252c' } }>Sample { element || 'block' }</span></div> } onAdd={ () => setAdded( ( count ) => count + 1 ) } /> : <p className="pigment-isolate-empty">Saved frames: { 2 + added }</p> }</div><CanvasToolbar canAdd={ false } focus={ mode === 'focus' } isolate={ mode === 'isolate' } canIsolate zoom={ 80 } onModeChange={ setMode } onZoomChange={ () => {} } onFit={ () => setMode( 'canvas' ) } /></div> } inspector={ <InspectorHeading title={ target.join( ' / ' ) } description="Style target fixture" /> } /></div>;
} };
