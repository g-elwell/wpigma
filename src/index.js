import { createRoot, useEffect, useRef, useState } from '@wordpress/element';
import { Button, Notice, Spinner, SelectControl, TextControl, TextareaControl, Modal, Popover } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as blocksStore, getBlockType } from '@wordpress/blocks';
import { registerCoreBlocks } from '@wordpress/block-library';
import domReady from '@wordpress/dom-ready';
import { __ } from '@wordpress/i18n';
import { store } from './store';
import { dirty, parseDocument, stableJSON, readPath } from './document';
import Inspector from './inspector';
import Canvas, { FrameNavigator, FrameInspector } from './canvas';
import { canvasStore } from './canvas-store';
import './index.css';
import './shell.css';

const elements = [ 'button', 'link', 'heading', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'caption', 'cite' ];
const fallbackStates = [ ':hover', ':focus', ':focus-visible', ':active', ':visited', ':link', ':any-link' ];
function download( text, filename ) {
	const url = URL.createObjectURL( new Blob( [ text ], { type: 'application/json' } ) );
	const a = document.createElement( 'a' );
	a.href = url; a.download = filename; a.click();
	setTimeout( () => URL.revokeObjectURL( url ), 1000 );
}
function JSONModal( { document, version, onApply, onClose } ) {
	const [ text, setText ] = useState( JSON.stringify( document, null, 2 ) );
	const [ error, setError ] = useState( '' );
	return <Modal title={ __( 'Design document', 'wpigma' ) } onRequestClose={ onClose } className="wpigma-code-modal">
		<p>{ __( 'Native Global Styles overrides. Theme file metadata is not editable here.', 'wpigma' ) }</p>
		<TextareaControl label="JSON" value={ text } onChange={ setText } rows={ 22 } />
		{ error && <Notice status="error" isDismissible={ false }>{ error }</Notice> }
		<Button variant="primary" onClick={ () => { try { onApply( parseDocument( text, version ) ); onClose(); } catch ( e ) { setError( e.message ); } } }>{ __( 'Apply document', 'wpigma' ) }</Button>
	</Modal>;
}
function Navigator( { mode, setMode, target, setTarget, blockTypes, document, base, schema } ) {
	const [ search, setSearch ] = useState( '' );
	const block = target.includes( 'blocks' ) ? target[ target.indexOf( 'blocks' ) + 1 ] : '';
	const element = target.includes( 'elements' ) ? target[ target.indexOf( 'elements' ) + 1 ] : '';
	const [ expanded, setExpanded ] = useState( {} );
	const [ showElements, setShowElements ] = useState( false );
	const selectTarget = ( b, e, s, v, bp = '' ) => { setTarget( [ ...( b ? [ 'blocks', b ] : [] ), ...( v ? [ 'variations', v ] : [] ), ...( b && bp ? [ bp ] : [] ), ...( e ? [ 'elements', e ] : [] ), ...( ! b && bp ? [ bp ] : [] ), ...( s ? [ s ] : [] ) ] ); };
	const knownElements = [ ...new Set( [ ...( schema?.elements || elements ), ...Object.keys( readPath( document, [ 'styles', 'elements' ] ) || {} ), ...Object.keys( readPath( base, [ 'styles', 'elements' ] ) || {} ) ] ) ];
	return <nav className="wpigma-nav" aria-label={ __( 'Design navigation', 'wpigma' ) }>
		<div className="wpigma-section-label">{ __( 'Design system', 'wpigma' ) }</div>
		{ [ [ 'tokens', __( 'Design tokens', 'wpigma' ) ], [ 'styles', __( 'Styles', 'wpigma' ) ], [ 'settings', __( 'Settings', 'wpigma' ) ] ].map( ( [ value, name ] ) => <Button key={ value } className={ 'wpigma-nav-item ' + ( mode === value ? 'is-active' : '' ) } onClick={ () => { setMode( value ); if ( value !== 'tokens' ) { selectTarget( '', '', '', '' ); } } }>{ name }</Button> ) }
		<div className="wpigma-section-label">{ __( 'Style targets', 'wpigma' ) }</div>
		<Button className={ 'wpigma-nav-item ' + ( mode === 'styles' && ! target.length ? 'is-active' : '' ) } onClick={ () => { setMode( 'styles' ); selectTarget( '', '', '', '' ); } }>{ __( 'Global', 'wpigma' ) }</Button>
		<TextControl label={ __( 'Search blocks and elements', 'wpigma' ) } value={ search } onChange={ setSearch } />
		<><Button className="wpigma-tree-heading" onClick={ () => setShowElements( ! showElements ) } aria-expanded={ showElements || !! search || ( ! block && !! element ) }>{ showElements ? '▾' : '▸' } { __( 'Elements', 'wpigma' ) }</Button>{ ( showElements || !! search || ( ! block && !! element ) ) && <div className="wpigma-tree-children">{ knownElements.filter( ( item ) => ! search || item.includes( search.toLowerCase() ) ).map( ( item ) => <Button key={ item } className={ 'wpigma-nav-item ' + ( ! block && element === item ? 'is-active' : '' ) } onClick={ () => { setMode( 'styles' ); selectTarget( '', item, '', '' ); } }>{ item }</Button> ) }</div> }</>
		<div className="wpigma-section-label">{ __( 'Blocks', 'wpigma' ) }</div>
		{ [ ...new Set( blockTypes.map( ( item ) => item.category || 'other' ) ) ].map( ( category ) => {
			const children = blockTypes.filter( ( item ) => ( item.category || 'other' ) === category && ( ! search || ( item.title + item.name ).toLowerCase().includes( search.toLowerCase() ) ) );
			const open = !! search || ( expanded[ category ] ?? ( category === 'text' || children.some( ( item ) => item.name === block ) ) );
			return children.length > 0 && <div key={ category }><Button className="wpigma-tree-heading" aria-expanded={ !! open } onClick={ () => setExpanded( { ...expanded, [ category ]: ! open } ) }>{ open ? '▾' : '▸' } { category.replace( /-/g, ' ' ) } <small>{ children.length }</small></Button>{ open && <div className="wpigma-tree-children">{ children.map( ( item ) => <Button key={ item.name } className={ 'wpigma-nav-item ' + ( block === item.name ? 'is-active' : '' ) } onClick={ () => { setMode( 'styles' ); selectTarget( item.name, '', '', '' ); } }>{ item.title || item.name }</Button> ) }</div> }</div>;
		} ) }

		<p className="wpigma-muted">{ __( 'Select a scope. Changes affect every matching element on the site when published.', 'wpigma' ) }</p>
	</nav>;
}
function ScopeOptions( { mode, target, setTarget, blockTypes, document, base, schema } ) {
	const block = target.includes( 'blocks' ) ? target[ target.indexOf( 'blocks' ) + 1 ] : '';
	const element = target.includes( 'elements' ) ? target[ target.indexOf( 'elements' ) + 1 ] : '';
	const variation = target.includes( 'variations' ) ? target[ target.indexOf( 'variations' ) + 1 ] : '';
	const state = target.find( ( item ) => item.startsWith( ':' ) ) || '';
	const breakpoint = target.find( ( item ) => schema?.breakpoints?.includes( item ) ) || '';
	const [ customVariation, setCustomVariation ] = useState( '' );
	const selectTarget = ( b, e, s, v, bp = '' ) => { setTarget( [ ...( b ? [ 'blocks', b ] : [] ), ...( v ? [ 'variations', v ] : [] ), ...( b && bp ? [ bp ] : [] ), ...( e ? [ 'elements', e ] : [] ), ...( ! b && bp ? [ bp ] : [] ), ...( s ? [ s ] : [] ) ] ); };
	const knownElements = [ ...new Set( [ ...( schema?.elements || elements ), ...Object.keys( readPath( document, [ 'styles', 'elements' ] ) || {} ), ...Object.keys( readPath( base, [ 'styles', 'elements' ] ) || {} ) ] ) ];
	const states = element ? schema?.elementStates?.[ element ] || ( ! schema ? fallbackStates : [] ) : schema?.blockStates?.[ block ] || [];
	const variations = [ ...new Set( [ ...( blockTypes.find( ( item ) => item.name === block )?.styles || [] ).map( ( item ) => item.name ), ...Object.keys( readPath( base, [ 'styles', 'blocks', block, 'variations' ] ) || {} ), ...Object.keys( readPath( document, [ 'styles', 'blocks', block, 'variations' ] ) || {} ), ...( variation ? [ variation ] : [] ) ] ) ];

	return <div className="wpigma-scope-options">
		{ mode === 'styles' && <>{ block && <><SelectControl label={ __( 'Block style variation', 'wpigma' ) } value={ variation } options={ [ { label: __( 'Default', 'wpigma' ), value: '' }, ...variations.map( ( item ) => ( { label: item, value: item } ) ) ] } onChange={ ( next ) => selectTarget( block, '', '', next ) } /><TextControl label={ __( 'Other variation slug', 'wpigma' ) } value={ customVariation } onChange={ setCustomVariation } /><Button variant="tertiary" disabled={ ! /^[a-z0-9-]+$/.test( customVariation ) } onClick={ () => selectTarget( block, '', '', customVariation ) }>{ __( 'Select variation', 'wpigma' ) }</Button></> }
		<SelectControl label={ __( 'Element', 'wpigma' ) } value={ element } options={ [ { label: __( 'Default', 'wpigma' ), value: '' }, ...knownElements.map( ( item ) => ( { label: item, value: item } ) ) ] } onChange={ ( next ) => selectTarget( block, next, '', variation ) } />
		{ ( block || element ) && schema?.breakpoints?.length > 0 && <SelectControl label={ __( 'Responsive style', 'wpigma' ) } value={ breakpoint } options={ [ { label: 'All viewports', value: '' }, ...schema.breakpoints.map( ( item ) => ( { label: item, value: item } ) ) ] } onChange={ ( next ) => selectTarget( block, element, '', variation, next ) } /> }
		{ states.length > 0 && ( block || ! breakpoint ) && <SelectControl label={ __( 'Interaction state', 'wpigma' ) } value={ state } options={ [ { label: __( 'Default', 'wpigma' ), value: '' }, ...states.map( ( item ) => ( { label: item, value: item } ) ) ] } onChange={ ( next ) => selectTarget( block, element, next, variation, breakpoint ) } /> }</> }</div>;
}

const panelLimits = { left: [ 180, 420 ], right: [ 270, 480 ] };
function clampPanelWidth( side, value ) {
	const [ min, max ] = panelLimits[ side ];
	return Math.min( max, Math.max( min, Math.round( value ) ) );
}
function readPanelWidths() {
	const defaults = { left: 240, right: 320 };
	try {
		const saved = JSON.parse( window.localStorage.getItem( 'wpigma-panel-widths-v1' ) || '{}' );
		return Object.fromEntries( Object.entries( defaults ).map( ( [ side, fallback ] ) => [ side, Number.isFinite( saved?.[ side ] ) ? clampPanelWidth( side, saved[ side ] ) : fallback ] ) );
	} catch { return defaults; }
}
function PanelResizer( { side, width, onResize } ) {
	const drag = useRef( null );
	const [ min, max ] = panelLimits[ side ];
	const label = side === 'left' ? __( 'Resize navigation sidebar', 'wpigma' ) : __( 'Resize inspector sidebar', 'wpigma' );
	const resize = ( value ) => onResize( clampPanelWidth( side, value ) );
	return <div role="separator" aria-orientation="vertical" aria-label={ label } aria-valuemin={ min } aria-valuemax={ max } aria-valuenow={ width } tabIndex={ 0 } className={ 'wpigma-panel-resizer is-' + side }
		onPointerDown={ ( event ) => { if ( event.button !== 0 ) { return; } event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture( event.pointerId ); drag.current = { x: event.clientX, width }; } }
		onPointerMove={ ( event ) => { if ( drag.current ) { resize( drag.current.width + ( event.clientX - drag.current.x ) * ( side === 'left' ? 1 : -1 ) ); } } }
		onPointerUp={ () => { drag.current = null; } } onPointerCancel={ () => { drag.current = null; } } onLostPointerCapture={ () => { drag.current = null; } }
		onDoubleClick={ () => resize( side === 'left' ? 240 : 320 ) }
		onKeyDown={ ( event ) => { if ( event.key === 'ArrowLeft' || event.key === 'ArrowRight' ) { event.preventDefault(); resize( width + ( event.key === 'ArrowRight' ? 16 : -16 ) * ( side === 'left' ? 1 : -1 ) ); } else if ( event.key === 'Home' || event.key === 'End' ) { event.preventDefault(); resize( event.key === 'Home' ? min : max ); } } } />;
}
function App() {
	const data = useSelect( ( select ) => {
		const s = select( store );
		return { bootstrap: s.getBootstrap(), designs: s.getDesigns(), editor: s.getEditor(), error: s.getError(), busy: s.isBusy(), resolved: s.getResolved(), registered: select( blocksStore ).getBlockTypes() };
	}, [] );
	const actions = useDispatch( store );
	const { copy: copyCanvas } = useDispatch( canvasStore );
	const [ mode, setMode ] = useState( 'styles' );
	const [ mobilePanel, setMobilePanel ] = useState( 'canvas' );
	const [ frameRequest, setFrameRequest ] = useState( null );
	const [ leftCollapsed, setLeftCollapsed ] = useState( false );
	const [ rightCollapsed, setRightCollapsed ] = useState( false );
	const [ panelWidths, setPanelWidths ] = useState( readPanelWidths );
	useEffect( () => { try { window.localStorage.setItem( 'wpigma-panel-widths-v1', JSON.stringify( panelWidths ) ); } catch { /* Preferences are optional in restricted browsers. */ } }, [ panelWidths ] );
	const inspect = ( block, element ) => { setMode( 'styles' ); setMobilePanel( 'inspector' ); setRightCollapsed( false ); if ( block ) { setTarget( [ 'blocks', block ] ); } else if ( element ) { setTarget( [ 'elements', element ] ); } };
	const selectFrame = () => { setMode( 'frame' ); setRightCollapsed( false ); };
	const requestFrame = ( next ) => { setFrameRequest( next ); setMobilePanel( 'canvas' ); };
	const clearSelection = () => { setMode( 'styles' ); setTarget( [] ); };
	const chooseMode = ( next ) => { setMode( next ); setMobilePanel( 'inspector' ); setRightCollapsed( false ); };
	const [ target, setTarget ] = useState( [] );
	const [ code, setCode ] = useState( false );
	const [ confirm, setConfirm ] = useState( '' );
	const [ message, setMessage ] = useState( '' );
	const isDirty = dirty( data.editor );
	const canvasPending = useSelect( ( select ) => select( canvasStore ).hasPending(), [] );
	useEffect( () => { const before = ( event ) => { if ( isDirty || canvasPending ) { event.preventDefault(); event.returnValue = ''; } }; window.addEventListener( 'beforeunload', before ); return () => window.removeEventListener( 'beforeunload', before ); }, [ isDirty, canvasPending ] );
	if ( ! data.bootstrap || ! data.editor ) { return <div className="wpigma-loading">{ data.error ? <><Notice status="error" isDismissible={ false }>{ data.error }</Notice><Button variant="secondary" onClick={ () => actions.refresh().catch( ( error ) => actions.setError( error.message ) ) }>Retry</Button></> : <Spinner /> }</div>; }
	const { editor, bootstrap } = data;
	const blocks = [ ...new Map( [ ...bootstrap.blocks.map( ( name ) => ( { name, title: name } ) ), ...data.registered ].map( ( item ) => [ item.name, item ] ) ).values() ].sort( ( a, b ) => ( a.title || a.name ).localeCompare( b.title || b.name ) );
	const switchDesign = ( value ) => {
		if ( isDirty && ! window.confirm( __( 'Discard unsaved changes?', 'wpigma' ) ) ) { return; }
		const record = data.designs.find( ( item ) => String( item.id ) === value );
		actions.openDesign( record || bootstrap.live, record ? undefined : 'Untitled draft' );
		setMessage( '' ); setFrameRequest( null ); clearSelection();
	};
	const onSave = async () => { const result = await actions.save(); if ( result ) { if ( ! editor.id ) { copyCanvas( 0, result.id ); } setMessage( __( 'Draft saved. The live website has not changed.', 'wpigma' ) ); } };
	return <div className="wpigma-app" aria-busy={ data.busy }>
		<header className="wpigma-header"><Button href={ window.wpigmaAdminUrl || "themes.php" } label={ __( "Exit WPigma", "wpigma" ) }>←</Button><div className="wpigma-brand"><span className="wpigma-mark">W</span><div><strong>WPigma</strong><small>{ bootstrap.themeName }</small></div></div>
			<SelectControl label={ __( 'Style draft', 'wpigma' ) } hideLabelFromVision value={ String( editor.id ) } disabled={ data.busy } options={ [ { label: 'New draft from published styles', value: '0' }, ...data.designs.map( ( item ) => ( { label: item.name, value: String( item.id ) } ) ) ] } onChange={ switchDesign } />
			<TextControl label={ __( 'Draft name', 'wpigma' ) } hideLabelFromVision value={ editor.name } disabled={ data.busy } onChange={ actions.setName } />
			<span className="wpigma-draft-label">{ isDirty ? 'Unsaved draft' : editor.id ? 'Saved draft' : 'New draft' }</span><div className="wpigma-header-actions">
			<Button variant="tertiary" disabled={ data.busy || ! editor.undo.length } onClick={ actions.undo }>Undo</Button><Button variant="tertiary" disabled={ data.busy || ! editor.redo.length } onClick={ actions.redo }>Redo</Button>
			<Button variant="tertiary" disabled={ data.busy } onClick={ () => setCode( true ) }>JSON</Button><Button variant="tertiary" onClick={ () => download( JSON.stringify( editor.document, null, 2 ), 'theme-overrides.json' ) }>Export</Button>
			<Button variant="secondary" disabled={ data.busy || ! editor.name.trim() || ( editor.id && ! isDirty ) } onClick={ onSave }>Save draft</Button>{ bootstrap.sitePreviewAvailable && <Button variant="secondary" disabled={ data.busy || ! editor.id || isDirty } onClick={ () => { const url = new URL( bootstrap.sitePreviewStart ); url.searchParams.set( 'draft', String( editor.id ) ); window.location.assign( url.href ); } }>{ __( 'Preview site', 'wpigma' ) }</Button> }<Button variant="primary" disabled={ data.busy || ! editor.id || isDirty } onClick={ () => setConfirm( 'publish' ) }>Publish</Button>
			</div></header>
		{ data.error && <Notice status="error" onRemove={ () => actions.setError( '' ) }>{ data.error }</Notice> }
		{ message && <Notice status="success" onRemove={ () => setMessage( '' ) }>{ message }</Notice> }
		<div className="wpigma-shell-tools"><Button aria-pressed={ ! leftCollapsed } onClick={ () => setLeftCollapsed( ! leftCollapsed ) }>{ __( 'Layers / assets', 'wpigma' ) }</Button><span className="wpigma-shell-spacer" /><Button aria-pressed={ ! rightCollapsed } onClick={ () => setRightCollapsed( ! rightCollapsed ) }>{ __( 'Inspector', 'wpigma' ) }</Button></div>
		<div className="wpigma-mobile-tabs">{ [ [ 'layers', __( 'Layers', 'wpigma' ) ], [ 'canvas', __( 'Canvas', 'wpigma' ) ], [ 'inspector', __( 'Inspector', 'wpigma' ) ] ].map( ( [ value, label ] ) => <Button key={ value } aria-pressed={ mobilePanel === value } className={ mobilePanel === value ? 'is-active' : '' } onClick={ () => setMobilePanel( value ) }>{ label }</Button> ) }</div>
		<div className={ 'wpigma-layout' + ( leftCollapsed ? ' is-left-collapsed' : '' ) + ( rightCollapsed ? ' is-right-collapsed' : '' ) } data-panel={ mobilePanel } style={ { '--left-preferred': panelWidths.left + 'px', '--right-preferred': panelWidths.right + 'px' } }>
			<aside className="wpigma-left"><FrameNavigator editor={ editor } bootstrap={ bootstrap } blockTypes={ blocks } onRequest={ requestFrame } onFrameSelect={ ( id ) => { selectFrame(); requestFrame( { type: 'reveal', id } ); } } onInspect={ inspect } /><Navigator mode={ mode } setMode={ chooseMode } target={ target } setTarget={ setTarget } blockTypes={ blocks } document={ editor.document } base={ bootstrap.base } schema={ bootstrap.schema } />
				<div className="wpigma-workspace-tools"><Button variant="tertiary" disabled={ data.busy } onClick={ () => switchDesign( '0' ) }>New from live</Button><Button variant="tertiary" disabled={ data.busy } onClick={ () => { if ( isDirty && ! window.confirm( 'Duplicate current unsaved changes?' ) ) { return; } actions.openDesign( { document: JSON.stringify( editor.document ), revision: editor.baseRevision }, editor.name + ' copy' ); } }>Duplicate draft</Button><Button variant="tertiary" onClick={ () => download( JSON.stringify( JSON.parse( bootstrap.live.document ), null, 2 ), 'live-overrides.json' ) }>Export published styles</Button><Button variant="tertiary" disabled={ data.busy || ! editor.id || isDirty } onClick={ () => setConfirm( 'rebase' ) }>Accept published baseline</Button><Button variant="tertiary" isDestructive disabled={ data.busy || ! editor.id } onClick={ () => setConfirm( 'delete' ) }>Delete draft</Button></div></aside>
			<Canvas key={ editor.id } editor={ editor } bootstrap={ bootstrap } resolved={ data.resolved } blockTypes={ blocks } onInspect={ inspect } onFrameSelect={ selectFrame } onClear={ clearSelection } request={ frameRequest } onRequestHandled={ () => setFrameRequest( null ) } />
			<aside className="wpigma-inspector"><div className="wpigma-sidebar-tabs">{ [ [ 'styles', __( 'Design', 'wpigma' ) ], [ 'settings', __( 'Settings', 'wpigma' ) ], [ 'tokens', __( 'Tokens', 'wpigma' ) ], [ 'frame', __( 'Frame', 'wpigma' ) ] ].map( ( [ value, label ] ) => <Button key={ value } aria-pressed={ mode === value } className={ mode === value ? 'is-active' : '' } onClick={ () => { if ( value === 'settings' ) { const block = target[ target.indexOf( 'blocks' ) + 1 ]; setTarget( target.includes( 'blocks' ) ? [ 'blocks', block ] : [] ); } chooseMode( value ); } }>{ label }</Button> ) }</div><div className="wpigma-inspector-heading"><small>{ mode === 'tokens' ? __( 'Design system', 'wpigma' ) : mode === 'frame' ? __( 'Preview only', 'wpigma' ) : __( 'Site-wide scope', 'wpigma' ) }</small><h2>{ mode === 'tokens' ? __( 'Design tokens', 'wpigma' ) : mode === 'frame' ? __( 'Frame', 'wpigma' ) : target.length ? target.filter( ( item ) => ! [ 'blocks', 'elements', 'variations' ].includes( item ) ).join( ' / ' ) : __( 'Global', 'wpigma' ) }</h2></div>{ mode === 'frame' ? <FrameInspector editor={ editor } onRequest={ requestFrame } onClear={ clearSelection } /> : <fieldset disabled={ data.busy }>{ mode === 'styles' && <div className="wpigma-inspector-scope"><p className="wpigma-muted">{ __( 'Changes apply to all matching blocks or elements when published.', 'wpigma' ) }</p><ScopeOptions mode={ mode } target={ target } setTarget={ setTarget } blockTypes={ blocks } document={ editor.document } base={ bootstrap.base } schema={ bootstrap.schema } /></div> }<Inspector key={ mode + ':' + target.join( '/' ) } mode={ mode } target={ target } document={ editor.document } base={ bootstrap.base } effective={ data.resolved?.config || bootstrap.base } onChange={ actions.edit } schema={ bootstrap.schema } /></fieldset> }</aside>
			{ ! leftCollapsed && <PanelResizer side="left" width={ panelWidths.left } onResize={ ( left ) => setPanelWidths( ( current ) => ( { ...current, left } ) ) } /> }
			{ ! rightCollapsed && <PanelResizer side="right" width={ panelWidths.right } onResize={ ( right ) => setPanelWidths( ( current ) => ( { ...current, right } ) ) } /> }
		</div>
		<Popover.Slot />
		{ code && <JSONModal document={ editor.document } version={ bootstrap.version } onApply={ actions.replaceDocument } onClose={ () => setCode( false ) } /> }
		{ confirm && <Modal title={ confirm === 'publish' ? 'Publish styles?' : confirm === 'rebase' ? 'Accept current live baseline?' : 'Delete draft?' } onRequestClose={ () => setConfirm( '' ) }><p>{ confirm === 'publish' ? 'This replaces the live Global Styles overrides for the active theme. Existing theme files are not changed.' : confirm === 'rebase' ? 'This acknowledges the current live design. The draft is not merged; publishing afterwards will replace the current live overrides. Review the differences first.' : 'This moves the selected draft to the trash. The live website is not changed.' }</p><Button variant="secondary" onClick={ () => setConfirm( '' ) }>Cancel</Button> <Button variant="primary" isDestructive={ confirm === 'delete' } onClick={ async () => { const action = confirm; setConfirm( '' ); if ( action === 'publish' ) { const result = await actions.publish(); if ( result ) { setMessage( stableJSON( JSON.parse( result.live.document ) ) === stableJSON( editor.document ) ? 'Design published to WordPress Global Styles.' : 'Published. WordPress normalised or removed some properties; compare the saved draft and live design.' ); } } else if ( action === 'rebase' ) { if ( await actions.rebase() ) { setMessage( 'Current live baseline accepted. The draft is unchanged.' ); } } else { await actions.deleteDesign( editor ); } } }>{ confirm === 'publish' ? 'Publish live' : confirm === 'rebase' ? 'Accept baseline' : 'Delete draft' }</Button></Modal> }
	</div>;
}

domReady( () => {
	const root = document.getElementById( 'wpigma-root' );
	if ( root ) { if ( ! getBlockType( 'core/paragraph' ) ) { registerCoreBlocks(); } createRoot( root ).render( <App /> ); }
} );
