import { useState } from '@wordpress/element';
import { Button, Modal } from '@wordpress/components';
import Inspector from '../src/inspector';
import { editDocument } from '../src/document';
import { Brand, DraftStatus, DesignSystemNavigation, InspectorHeading, NavigationRow, ShellTools, MobileTabs, WorkspaceLayout, FrameHeader, CanvasToolbar } from '../src/ui';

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
						<article key={ frame.name } className={ 'wpigma-preview-card' + ( selection.type === frame.name ? ' is-selected' : '' ) } style={ { top: 40, left: ( mode === 'focus' ? 40 : frame.left ) * scale, width: frame.width * scale } }>
							<FrameHeader frame={ frame } onPointerDown={ () => onSelect( { type: frame.name } ) } onConfigure={ () => setEditing( frame.name ) } onToggleRenderer={ () => setFrames( ( current ) => current.map( ( item ) => item.name === frame.name ? { ...item, renderer: item.renderer === 'editor' ? 'frontend' : 'editor' } : item ) ) } />
							<div className="wpigma-frame-viewport" style={ { height: frame.height * scale } } onClick={ () => onSelect( { type: frame.name } ) }>
								<div className="wpigma-story-page" style={ { width: frame.width, height: frame.height, transform: 'scale(' + scale + ')', transformOrigin: 'top left', background: '#faf8f1', color: '#20252c' } }>
									<span>Field notes / Issue 01</span><h2>Make room for what matters.</h2><p>Thoughtful spaces, good materials and everyday rituals.</p><div style={ { height: 150, background: '#44644a', marginTop: 24 } } />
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

function WorkspaceDemo( { direction, initialSelection = 'tokens', initialZoom = 100 } ) {
	const [ selection, setSelection ] = useState( { type: initialSelection } );
	const [ leftCollapsed, setLeft ] = useState( false );
	const [ rightCollapsed, setRight ] = useState( false );
	const [ mobile, setMobile ] = useState( 'canvas' );
	const choose = ( next ) => { setSelection( next ); setRight( false ); setMobile( 'inspector' ); };
	return <div className={ 'wpigma-app wpigma-story-layout' + ( direction ? ' wpigma-exploration' : '' ) } data-direction={ direction }><header className="wpigma-header"><Brand themeName="Twenty Twenty-Five" /><strong>Editorial refresh</strong><DraftStatus saved /><div className="wpigma-header-actions"><Button disabled>Undo</Button><Button variant="secondary" disabled>Save draft</Button><Button variant="primary" disabled>Publish</Button></div></header><ShellTools leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } onToggleLeft={ () => setLeft( ! leftCollapsed ) } onToggleRight={ () => setRight( ! rightCollapsed ) } /><MobileTabs active={ mobile } onChange={ setMobile } /><WorkspaceLayout leftCollapsed={ leftCollapsed } rightCollapsed={ rightCollapsed } mobilePanel={ mobile } left={ <Navigation selection={ selection } onSelect={ choose } /> } canvas={ <CanvasFixture selection={ selection } onSelect={ choose } initialZoom={ initialZoom } /> } inspector={ selection.type === 'tokens' || selection.type === 'global-styles' ? <TokenInspector key={ selection.type } mode={ selection.type === 'tokens' ? 'tokens' : 'styles' } /> : <InspectorHeading title={ selection.type === 'global-settings' ? 'Global settings' : selection.type } description="Preview fixture" /> } /></div>;
}
export const Desktop = { render: () => <WorkspaceDemo /> };
export const Mobile = { render: () => <WorkspaceDemo /> };

// The exact same fixture, data, selection and controls for every exploration.
// Only preview-scoped CSS changes. No production styles are imported from here.
const exploration = ( direction ) => ( {
	render: () => <WorkspaceDemo direction={ direction } initialSelection="global-styles" initialZoom={ 80 } />,
} );
export const ExplorationCurrent = exploration( 'current' );
export const ExplorationPrecision = exploration( 'precision' );
export const ExplorationRefined = exploration( 'refined' );
export const ExplorationStudio = exploration( 'studio' );
