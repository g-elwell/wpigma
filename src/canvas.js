import { useState, useEffect, useMemo, useRef } from '@wordpress/element';
import { Button, Modal, SelectControl, TextControl, Spinner, Notice, SlotFillProvider } from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { parse, serialize } from '@wordpress/blocks';
import { BlockPreview, BlockEditorProvider, BlockCanvas, BlockContextProvider, BlockTools, Inserter } from '@wordpress/block-editor';
import { __ } from '@wordpress/i18n';
import { store } from './store';
import { canvasStore } from './canvas-store';
import { makeFrame, nextPosition, MAX_FRAMES } from './frames';
import { stableJSON } from './document';
import { getDefaultPreview, getBlockPreview } from './block-previews';

const frameId = () => globalThis.crypto?.randomUUID?.() || `frame-${ Date.now() }-${ Math.random().toString( 36 ).slice( 2 ) }`;
const query = { context: 'edit', per_page: 100 };
const publishedQuery = { ...query, status: 'publish' };
const title = ( item ) => item.title?.raw || item.title?.rendered || ( typeof item.title === 'string' ? item.title : '' ) || item.name || item.slug || String( item.id );
const emptyFrame = makeFrame( 'empty' );
const emptyArray = [];
const noop = () => {};
const options = ( items ) => [ { label: __( 'Choose…', 'wpigma' ), value: '' }, ...items.map( ( item ) => ( { label: title( item ), value: String( item.id ) } ) ) ];
const sourceOptions = [ [ 'style-book', 'Style book' ], [ 'block', 'Individual block' ], [ 'composition', 'Custom block composition' ], [ 'pattern', 'Pattern' ], [ 'template', 'Template' ], [ 'part', 'Template part' ], [ 'post', 'Post or page' ], [ 'url', 'Site URL' ] ].map( ( [ value, label ] ) => ( { value, label: __( label, 'wpigma' ) } ) );
function useContent() {
	return useSelect( ( select ) => {
		const core = select( coreStore );
		return {
			posts: core.getEntityRecords( 'postType', 'post', publishedQuery ),
			pages: core.getEntityRecords( 'postType', 'page', publishedQuery ),
			templates: core.getEntityRecords( 'postType', 'wp_template', query ),
			parts: core.getEntityRecords( 'postType', 'wp_template_part', query ),
			savedPatterns: core.getEntityRecords( 'postType', 'wp_block', publishedQuery ),
			patterns: core.getBlockPatterns?.() || window.wpigmaSettings?.__experimentalBlockPatterns || emptyArray,
		};
	}, [] );
}
function getContent( data ) {
	return {
		posts: [ ...( data.posts || [] ).map( ( item ) => ( { ...item, postId: item.id, kind: 'post', id: `post:${ item.id }` } ) ), ...( data.pages || [] ).map( ( item ) => ( { ...item, postId: item.id, kind: 'page', id: `page:${ item.id }` } ) ) ],
		templates: data.templates || [], parts: data.parts || [],
		patterns: [ ...( data.patterns || [] ).map( ( item ) => ( { ...item, id: 'registered:' + item.name } ) ), ...( data.savedPatterns || [] ).map( ( item ) => ( { ...item, id: 'saved:' + item.id } ) ) ],
	};
}
function rawContent( record ) { return typeof record?.content === 'string' ? record.content : record?.content?.raw; }
function useFrameSource( frame, data, home ) {
	const post = data.posts.find( ( item ) => item.id === ( frame.source === 'post' ? frame.record : frame.post ) );
	const collection = frame.source === 'pattern' ? data.patterns : frame.source === 'template' ? data.templates : frame.source === 'part' ? data.parts : [];
	const record = collection.find( ( item ) => String( item.id ) === frame.record );
	const markup = frame.source === 'composition' ? frame.markup : rawContent( frame.source === 'post' ? post : record );
	const blocks = useMemo( () => {
		if ( frame.source === 'block' ) { return getBlockPreview( frame.block ); }
		if ( frame.source === 'style-book' ) { return getDefaultPreview(); }
		return markup === undefined ? [] : parse( markup );
	}, [ frame.source, frame.block, markup ] );
	const missing = [ 'pattern', 'template', 'part', 'post' ].includes( frame.source ) && markup === undefined;
	const request = useMemo( () => {
		if ( missing || frame.renderer !== 'frontend' ) { return null; }
		if ( frame.source === 'url' ) { return { url: frame.url || home }; }
		if ( frame.source === 'post' ) { return post?.link ? { url: post.link } : null; }
		if ( frame.source === 'template' ) { return { url: post?.link || home, template: frame.record }; }
		return { url: post?.link || home, fragment: markup ?? serialize( blocks ) };
	}, [ missing, frame.renderer, frame.source, frame.url, frame.record, post?.link, home, blocks, markup ] );
	return { blocks, request, missing, context: post ? { postId: post.postId, postType: post.kind } : {} };
}
function FrameSettings( { frame, data, blockTypes, home, onApply, onClose } ) {
	const [ draft, setDraft ] = useState( frame );
	const update = ( patch ) => setDraft( ( current ) => ( { ...current, ...patch } ) );
	const records = draft.source === 'post' ? data.posts : draft.source === 'template' ? data.templates : draft.source === 'part' ? data.parts : draft.source === 'pattern' ? data.patterns : null;
	return <Modal title={ __( 'Preview frame', 'wpigma' ) } onRequestClose={ onClose } className="wpigma-frame-dialog">
		<TextControl label={ __( 'Name', 'wpigma' ) } value={ draft.name } onChange={ ( name ) => update( { name } ) } />
		<SelectControl label={ __( 'Source', 'wpigma' ) } value={ draft.source } options={ sourceOptions } onChange={ ( source ) => update( { source, record: '', renderer: source === 'url' ? 'frontend' : draft.renderer } ) } />
		{ draft.source === 'block' && <SelectControl label={ __( 'Block', 'wpigma' ) } value={ draft.block } options={ blockTypes.map( ( item ) => ( { label: item.title || item.name, value: item.name } ) ) } onChange={ ( block ) => update( { block } ) } /> }
		{ records && <SelectControl label={ __( 'Content', 'wpigma' ) } value={ draft.record } options={ options( records ) } onChange={ ( record ) => update( { record, name: title( records.find( ( item ) => String( item.id ) === record ) || draft ) } ) } /> }
		{ [ 'template', 'part', 'composition', 'pattern', 'block' ].includes( draft.source ) && <SelectControl label={ __( 'Post context (optional)', 'wpigma' ) } value={ draft.post } options={ options( data.posts ) } onChange={ ( post ) => update( { post } ) } /> }
		{ draft.source === 'url' && <TextControl label={ __( 'Same-site URL', 'wpigma' ) } value={ draft.url || home } onChange={ ( url ) => update( { url } ) } /> }
		<SelectControl label={ __( 'Rendering', 'wpigma' ) } value={ draft.renderer } disabled={ draft.source === 'url' } options={ [ { value: 'editor', label: __( 'Block editor', 'wpigma' ) }, { value: 'frontend', label: __( 'Front end', 'wpigma' ) } ] } onChange={ ( renderer ) => update( { renderer } ) } />
		<div className="wpigma-dimensions"><TextControl type="number" min={ 240 } max={ 1920 } label={ __( 'Width (px)', 'wpigma' ) } value={ String( draft.width ) } onChange={ ( width ) => update( { width } ) } /><TextControl type="number" min={ 120 } max={ 2400 } label={ __( 'Height (px)', 'wpigma' ) } value={ String( draft.height ) } onChange={ ( height ) => update( { height } ) } /></div>
		<div className="wpigma-dimensions"><TextControl type="number" min={ 0 } max={ 30000 } label="Canvas X" value={ String( draft.x ) } onChange={ ( x ) => update( { x } ) } /><TextControl type="number" min={ 0 } max={ 30000 } label="Canvas Y" value={ String( draft.y ) } onChange={ ( y ) => update( { y } ) } /></div>
		<p className="wpigma-muted">{ __( 'Frame content and viewport are independent of the live site. URL previews are front-end only.', 'wpigma' ) }</p>
		<Button variant="primary" disabled={ ! draft.name.trim() || ( !! records && ! draft.record ) } onClick={ () => onApply( draft ) }>{ __( 'Apply frame', 'wpigma' ) }</Button>
	</Modal>;
}
function CompositionEditor( { initial, settings, onApply, onClose } ) {
	const [ blocks, setBlocks ] = useState( initial );
	const editorSettings = useMemo( () => ( { ...settings, templateLock: false, richEditingEnabled: true, isPreviewMode: false, __unstableIsPreviewMode: false, allowedBlockTypes: true } ), [ settings ] );
	return <Modal title={ __( 'Edit preview composition', 'wpigma' ) } onRequestClose={ onClose } className="wpigma-composition-dialog">
		<p>{ __( 'This is a private copy of blocks for this frame. It does not edit a post, pattern or template.', 'wpigma' ) }</p>
		<SlotFillProvider><BlockEditorProvider value={ blocks } settings={ editorSettings } onInput={ setBlocks } onChange={ setBlocks }><div className="wpigma-composition-toolbar"><Inserter /></div><BlockTools><BlockCanvas height="55vh" styles={ settings.styles } /></BlockTools></BlockEditorProvider></SlotFillProvider>
		<Button variant="primary" onClick={ () => onApply( serialize( blocks ) ) }>{ __( 'Save composition', 'wpigma' ) }</Button>
	</Modal>;
}
function Frontend( { request, document, onStatus, reload } ) {
	const { preview } = useDispatch( store );
	const [ result, setResult ] = useState( null );
	const [ error, setError ] = useState( '' );
	const [ refresh, setRefresh ] = useState( 0 );
	const key = stableJSON( [ request, document, refresh, reload ] );
	useEffect( () => {
		if ( ! request ) { setError( 'This frame has no available front-end URL.' ); onStatus( 'error' ); return; }
		const controller = new AbortController();
		setError( '' ); onStatus( 'updating' );
		const timer = setTimeout( async () => {
			try {
				const response = await preview( document, request, controller.signal );
				if ( ! controller.signal.aborted && response?.url ) { setResult( { url: response.url, key } ); }
			} catch ( e ) { if ( ! controller.signal.aborted ) { setError( e.message ); onStatus( 'error' ); } }
		}, 550 );
		return () => { clearTimeout( timer ); controller.abort(); };
	}, [ key ] );
	return <>{ result && <iframe title={ __( 'Front-end preview', 'wpigma' ) } src={ result.url } sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" onLoad={ () => { if ( result.key === key ) { onStatus( 'ready' ); } } } /> }{ error ? <div className="wpigma-preview-error"><Notice status="error" isDismissible={ false }>{ error }</Notice><Button onClick={ () => setRefresh( refresh + 1 ) }>Retry</Button></div> : ! result && <Spinner /> }</>;
}
function usePreviewSelection( ref, callback, enabled ) {
	const latest = useRef( callback ); latest.current = callback;
	useEffect( () => {
		if ( ! enabled || ! ref.current ) { return; }
		const root = ref.current;
		const cleanups = new Map();
		const listen = ( event ) => {
			let node = event.target;
			// Native BlockPreview disables interaction inside its iframe. Hit-test the
			// underlying block wrappers from the outer preview surface instead.
			if ( node.ownerDocument === root.ownerDocument && ! node.closest?.( '[data-type], [data-wpigma-block]' ) ) {
				for ( const iframe of root.querySelectorAll( 'iframe' ) ) {
					const rect = iframe.getBoundingClientRect();
					if ( event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom || ! rect.width || ! rect.height ) { continue; }
					try {
						const x = ( event.clientX - rect.left ) * iframe.clientWidth / rect.width;
						const y = ( event.clientY - rect.top ) * iframe.clientHeight / rect.height;
						const nodes = [ ...iframe.contentDocument.querySelectorAll( '[data-type], [data-wpigma-block], h1,h2,h3,h4,h5,h6,a,button,figcaption,cite' ) ];
						node = nodes.reverse().find( ( item ) => { const bounds = item.getBoundingClientRect(); return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom; } ) || node;
					} catch ( e ) { /* Keep the navigator available for inaccessible frames. */ }
				}
			}
			const block = node.closest?.( '[data-type], [data-wpigma-block]' );
			const name = block?.getAttribute( 'data-type' ) || block?.getAttribute( 'data-wpigma-block' );
			const element = node.closest?.( 'h1,h2,h3,h4,h5,h6,a,button,figcaption,cite' )?.tagName.toLowerCase();
			if ( ! name && ! element ) { return; }
			event.preventDefault(); event.stopPropagation();
			latest.current( name, element === 'a' ? 'link' : element === 'figcaption' ? 'caption' : element );
		};
		const attach = () => {
			for ( const [ iframe, cleanup ] of cleanups ) { if ( ! root.contains( iframe ) ) { cleanup(); cleanups.delete( iframe ); } }
			for ( const iframe of root.querySelectorAll( 'iframe' ) ) {
				const bind = () => { try { const doc = iframe.contentDocument; if ( doc ) { doc.addEventListener( 'click', listen, true ); return () => doc.removeEventListener( 'click', listen, true ); } } catch ( e ) { /* Cross-origin pages cannot be inspected. */ } };
				if ( ! cleanups.has( iframe ) ) { let remove = bind(); const reload = () => { remove?.(); remove = bind(); }; iframe.addEventListener( 'load', reload ); cleanups.set( iframe, () => { remove?.(); iframe.removeEventListener( 'load', reload ); } ); }
			}
		};
		const observer = new MutationObserver( attach ); observer.observe( root, { subtree: true, childList: true } ); attach(); root.addEventListener( 'click', listen, true );
		return () => { root.removeEventListener( 'click', listen, true ); observer.disconnect(); cleanups.forEach( ( cleanup ) => cleanup() ); };
	}, [ ref, enabled ] );
}
function PreviewFrame( { frame, scale, focus, selected, data, home, document, reload, onSelect, onInspect, onConfigure, onMove, onFocus } ) {
	const { blocks, request, missing, context } = useFrameSource( frame, data, home );
	const root = useRef(); const body = useRef(); const drag = useRef();
	const [ visible, setVisible ] = useState( focus );
	const [ offset, setOffset ] = useState( null );
	const [ status, setStatus ] = useState( 'updating' );
	useEffect( () => {
		if ( focus ) { setVisible( true ); return; }
		const observer = new IntersectionObserver( ( [ entry ] ) => setVisible( entry.isIntersecting ), { rootMargin: '160px' } );
		observer.observe( root.current ); return () => observer.disconnect();
	}, [ focus ] );
	usePreviewSelection( body, ( block, element ) => { onSelect(); onInspect( block, element ); }, visible );
	const width = frame.width * scale;
	const height = frame.height * scale;
	return <article ref={ root } className={ 'wpigma-preview-card' + ( selected ? ' is-selected' : '' ) } style={ { width, ...( focus ? {} : { position: 'absolute', left: ( offset?.x ?? frame.x ) * scale, top: ( offset?.y ?? frame.y ) * scale } ) } }>
		<header className="wpigma-frame-bar" onDoubleClick={ onFocus } onPointerDown={ ( event ) => { if ( event.target.closest( 'button' ) ) { return; } onSelect(); if ( focus ) { return; } event.currentTarget.setPointerCapture( event.pointerId ); drag.current = { x: event.clientX, y: event.clientY }; } } onPointerMove={ ( event ) => { if ( drag.current ) { setOffset( { x: Math.max( 0, frame.x + ( event.clientX - drag.current.x ) / scale ), y: Math.max( 0, frame.y + ( event.clientY - drag.current.y ) / scale ) } ); } } } onPointerUp={ () => { if ( drag.current && offset ) { onMove( offset ); } drag.current = null; setOffset( null ); } } onPointerCancel={ () => { drag.current = null; setOffset( null ); } }>
			<span className="wpigma-frame-name" title={ frame.name }>{ frame.name }</span><span>{ frame.width } × { frame.height }</span>
			<Button size="small" label={ __( 'Frame settings', 'wpigma' ) } onClick={ onConfigure }>⋯</Button>
		</header>
		<div className="wpigma-frame-viewport" style={ { height } } onClick={ onSelect }>
			<div ref={ body } className="wpigma-frame-render" style={ { width: frame.width, height: frame.height, transform: `scale(${ scale })` } }>
				{ ! visible ? <div className="wpigma-frame-placeholder">{ __( 'Preview suspended', 'wpigma' ) }</div> : missing ? <div className="wpigma-frame-placeholder">{ __( 'Choose available content in frame settings.', 'wpigma' ) }</div> : frame.renderer === 'frontend' ? <Frontend request={ request } document={ document } onStatus={ setStatus } reload={ reload } /> : ! blocks.length ? <div className="wpigma-frame-placeholder">{ __( 'Empty preview. Use Edit blocks to add content.', 'wpigma' ) }</div> : <BlockContextProvider value={ context }><BlockPreview blocks={ blocks } viewportWidth={ frame.width } /></BlockContextProvider> }
			</div>
		</div>
		{ frame.renderer === 'frontend' && visible && status === 'updating' && <span className="wpigma-frame-updating">{ __( 'Updating…', 'wpigma' ) }</span> }
	</article>;
}
export default function Canvas( { editor, bootstrap, resolved, blockTypes, onInspect } ) {
	const { resolve } = useDispatch( store );
	const { change, retry } = useDispatch( canvasStore );
	const { canvas, status, error } = useSelect( ( select ) => { const s = select( canvasStore ); return { canvas: s.getCanvas( editor.id ), status: s.getStatus( editor.id ), error: s.getError( editor.id ) }; }, [ editor.id ] );
	const content = useContent();
	const data = useMemo( () => getContent( content ), [ content.posts, content.pages, content.templates, content.parts, content.patterns, content.savedPatterns ] );
	const active = canvas?.frames.find( ( frame ) => frame.id === canvas.active );
	const activeSource = useFrameSource( active || emptyFrame, data, bootstrap.home );
	const [ reloads, setReloads ] = useState( {} );
	const [ configuring, setConfiguring ] = useState( null ); const [ editing, setEditing ] = useState( null );
	const stage = useRef(); const pan = useRef(); const [ stageWidth, setStageWidth ] = useState( 700 );
	const key = stableJSON( editor.document );
	useEffect( () => { const controller = new AbortController(); const timer = setTimeout( () => resolve( editor.document, key, controller.signal ), 180 ); return () => { clearTimeout( timer ); controller.abort(); }; }, [ key ] );
	useEffect( () => { if ( ! stage.current ) { return; } const observer = new ResizeObserver( ( [ entry ] ) => setStageWidth( entry.contentRect.width ) ); observer.observe( stage.current ); return () => observer.disconnect(); }, [ !! canvas ] );
	const settings = useMemo( () => ( { ...window.wpigmaSettings, isPreviewMode: true, __unstableIsPreviewMode: true, __experimentalFeatures: resolved?.config?.settings || bootstrap.base.settings, styles: [ ...( window.wpigmaSettings?.styles || [] ), { css: resolved?.css || '' } ] } ), [ resolved, bootstrap.base.settings ] );
	if ( ! canvas ) { return <div className="wpigma-canvas wpigma-loading">{ error ? <><Notice status="error">{ error }</Notice><Button onClick={ () => retry( editor.id ) }>Retry</Button></> : <Spinner /> }</div>; }
	const dispatch = ( action ) => change( editor.id, action );
	const focus = canvas.mode === 'focus';
	const scale = focus ? Math.min( 1, Math.max( 0.1, ( stageWidth - 32 ) / ( active?.width || 768 ) ) ) : canvas.zoom / 100;
	const newFrame = () => setConfiguring( { add: true, frame: makeFrame( frameId(), { ...nextPosition( canvas.frames, canvas.active ), name: 'New frame' } ) } );
	const update = ( id, patch ) => dispatch( { type: 'update', id, patch } );
	const bounds = { width: Math.max( stageWidth, ...canvas.frames.map( ( frame ) => ( frame.x + frame.width + 100 ) * scale ) ), height: Math.max( 600, ...canvas.frames.map( ( frame ) => ( frame.y + frame.height + 160 ) * scale ) ) };
	const selectFrame = ( id ) => { if ( id !== canvas.active ) { dispatch( { type: 'select', id } ); } };
	const duplicate = () => { if ( active && canvas.frames.length < MAX_FRAMES ) { const id = frameId(); dispatch( { type: 'add', frame: makeFrame( id, { ...active, id, ...nextPosition( canvas.frames, active.id ), name: active.name + ' copy' } ) } ); } };
	return <section className="wpigma-canvas" aria-label={ __( 'Design canvas', 'wpigma' ) }>
		<div className="wpigma-canvas-toolbar"><Button variant="primary" disabled={ canvas.frames.length >= MAX_FRAMES } onClick={ newFrame }>+ { __( 'Add frame', 'wpigma' ) }</Button><div className="wpigma-segment"><Button className={ focus ? 'is-active' : '' } onClick={ () => dispatch( { type: 'mode', mode: 'focus' } ) }>Focus</Button><Button className={ ! focus ? 'is-active' : '' } onClick={ () => dispatch( { type: 'mode', mode: 'canvas' } ) }>Canvas</Button></div>
			<SelectControl label={ __( 'Active frame', 'wpigma' ) } hideLabelFromVision value={ canvas.active } options={ canvas.frames.map( ( frame ) => ( { value: frame.id, label: frame.name } ) ) } onChange={ selectFrame } />
			{ ! focus && <div className="wpigma-segment wpigma-zoom"><Button disabled={ canvas.zoom <= 10 } onClick={ () => dispatch( { type: 'zoom', zoom: canvas.zoom - 10 } ) }>−</Button><span>{ canvas.zoom }%</span><Button disabled={ canvas.zoom >= 100 } onClick={ () => dispatch( { type: 'zoom', zoom: canvas.zoom + 10 } ) }>+</Button><Button onClick={ () => { const width = Math.max( 1, ...canvas.frames.map( ( frame ) => frame.x + frame.width + 48 ) ); const height = Math.max( 1, ...canvas.frames.map( ( frame ) => frame.y + frame.height + 80 ) ); dispatch( { type: "zoom", zoom: Math.floor( 100 * Math.min( stageWidth / width, stage.current.clientHeight / height, 1 ) ) } ); stage.current.scrollTo( 0, 0 ); } }>Fit</Button></div> }
			<span className="wpigma-preview-status" role="status">{ status === 'error' ? 'Canvas not saved' : status === 'saving' ? 'Saving canvas…' : resolved?.key === key ? 'Canvas saved' : 'Resolving styles…' }</span>{ status === 'error' && <Button onClick={ () => retry( editor.id ) }>Retry</Button> }</div>
		{ error && <Notice status="error" isDismissible={ false }>{ error }</Notice> }
		{ active && <div className="wpigma-active-toolbar"><strong>{ active.name }</strong><span>{ active.width } × { active.height }</span><div className="wpigma-segment"><Button className={ active.renderer === 'editor' ? 'is-active' : '' } disabled={ active.source === 'url' } onClick={ () => update( active.id, { renderer: 'editor' } ) }>Editor</Button><Button className={ active.renderer === 'frontend' ? 'is-active' : '' } onClick={ () => update( active.id, { renderer: 'frontend' } ) }>Front end</Button></div><Button size="small" onClick={ () => setConfiguring( { frame: active, add: false } ) }>Frame settings</Button>{ active.renderer === "frontend" && <Button size="small" onClick={ () => setReloads( ( current ) => ( { ...current, [ active.id ]: ( current[ active.id ] || 0 ) + 1 } ) ) }>Refresh</Button> }<Button size="small" disabled={ activeSource.missing || active.source === 'url' } onClick={ () => setEditing( { frame: active, blocks: activeSource.blocks } ) }>Edit blocks</Button><Button size="small" disabled={ canvas.frames.length >= MAX_FRAMES } onClick={ duplicate }>Duplicate</Button><Button size="small" isDestructive onClick={ () => dispatch( { type: 'remove', id: active.id } ) }>Remove</Button></div> }
		<div ref={ stage } className={ 'wpigma-stage ' + ( focus ? 'is-focus' : 'is-canvas' ) } onPointerDown={ ( event ) => { if ( focus || event.target.closest( '.wpigma-preview-card, button, input, select' ) ) { return; } pan.current = { x: event.clientX, y: event.clientY, left: stage.current.scrollLeft, top: stage.current.scrollTop }; event.currentTarget.setPointerCapture( event.pointerId ); } } onPointerMove={ ( event ) => { if ( pan.current ) { stage.current.scrollLeft = pan.current.left + pan.current.x - event.clientX; stage.current.scrollTop = pan.current.top + pan.current.y - event.clientY; } } } onPointerUp={ () => { pan.current = null; } } onPointerCancel={ () => { pan.current = null; } }>
			{ ! canvas.frames.length && <div className="wpigma-empty-canvas"><h2>{ __( 'Start with a frame', 'wpigma' ) }</h2><p>{ __( 'Choose blocks, a pattern or an existing page.', 'wpigma' ) }</p><Button variant="primary" onClick={ newFrame }>Add frame</Button></div> }
			<SlotFillProvider><BlockEditorProvider value={ emptyArray } settings={ settings } onInput={ noop } onChange={ noop }><div className="wpigma-board" style={ focus ? {} : bounds }>{ ( focus ? active ? [ active ] : [] : canvas.frames ).map( ( frame ) => <PreviewFrame key={ frame.id } frame={ frame } selected={ canvas.active === frame.id } focus={ focus } scale={ scale } data={ data } home={ bootstrap.home } document={ editor.document } reload={ reloads[ frame.id ] || 0 } onSelect={ () => selectFrame( frame.id ) } onInspect={ onInspect } onConfigure={ () => setConfiguring( { frame, add: false } ) } onMove={ ( patch ) => update( frame.id, patch ) } onFocus={ () => { selectFrame( frame.id ); dispatch( { type: 'mode', mode: 'focus' } ); } } /> ) }</div></BlockEditorProvider></SlotFillProvider>
		</div>
		<div className="wpigma-canvas-footer">{ canvas.frames.length } / { MAX_FRAMES } { __( 'frames · All previews share the same draft design. Drag frame headers or the canvas background.', 'wpigma' ) }</div>
		{ configuring && <FrameSettings frame={ configuring.frame } data={ data } blockTypes={ blockTypes } home={ bootstrap.home } onClose={ () => setConfiguring( null ) } onApply={ ( frame ) => { if ( configuring.add ) { dispatch( { type: 'add', frame } ); } else { update( frame.id, frame ); } setConfiguring( null ); } } /> }
		{ editing && <CompositionEditor initial={ editing.blocks } settings={ settings } onClose={ () => setEditing( null ) } onApply={ ( markup ) => { update( editing.frame.id, { source: 'composition', markup } ); setEditing( null ); } } /> }
	</section>;
}
