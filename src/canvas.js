import { FrameHeader, CanvasToolbar, LayerRow, FrameSection } from './ui';
import {
	FrameSettings,
	sourceRecords,
	sourceOptions,
} from './ui/frame-settings';
import { useState, useEffect, useMemo, useRef } from '@wordpress/element';
import {
	Button,
	Modal,
	Spinner,
	Notice,
	SlotFillProvider,
} from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { getBlockType, parse, serialize } from '@wordpress/blocks';
// The declared WordPress package is externalised by dependency extraction.
// The legacy import resolver does not understand its package exports.
import {
	BlockPreview,
	BlockEditorProvider,
	BlockCanvas,
	BlockContextProvider,
	BlockTools,
	Inserter,
} from '@wordpress/block-editor'; // eslint-disable-line import/no-unresolved
import { __ } from '@wordpress/i18n';
import { store } from './store';
import { canvasStore } from './canvas-store';
import { makeFrame, nextPosition, MAX_FRAMES, frameHeight } from './frames';
import { stableJSON } from './document';
import { fitViewport } from './canvas-view';
import { sameBlockPath, isPathAncestor, uniqueBlockPath } from './selection';
import { getDefaultPreview, getBlockPreview } from './block-previews';
import Isolate, { simulatedStateCSS } from './isolate';

const createFrameId = () =>
	globalThis.crypto?.randomUUID?.() ||
	`frame-${ Date.now() }-${ Math.random().toString( 36 ).slice( 2 ) }`;
const query = { context: 'edit', per_page: 100 };
const publishedQuery = { ...query, status: 'publish' };
const emptyFrame = makeFrame( 'empty' );
const emptyArray = [];
const noop = () => {};
function useContent() {
	return useSelect( ( select ) => {
		const core = select( coreStore );
		return {
			posts: core.getEntityRecords( 'postType', 'post', publishedQuery ),
			pages: core.getEntityRecords( 'postType', 'page', publishedQuery ),
			templates: core.getEntityRecords(
				'postType',
				'wp_template',
				query
			),
			parts: core.getEntityRecords(
				'postType',
				'wp_template_part',
				query
			),
			savedPatterns: core.getEntityRecords(
				'postType',
				'wp_block',
				publishedQuery
			),
			patterns:
				core.getBlockPatterns?.() ||
				window.pigmentSettings?.__experimentalBlockPatterns ||
				emptyArray,
		};
	}, [] );
}
function getContent( data ) {
	return {
		posts: [
			...( data.posts || [] ).map( ( item ) => ( {
				...item,
				postId: item.id,
				kind: 'post',
				id: `post:${ item.id }`,
			} ) ),
			...( data.pages || [] ).map( ( item ) => ( {
				...item,
				postId: item.id,
				kind: 'page',
				id: `page:${ item.id }`,
			} ) ),
		],
		templates: data.templates || [],
		parts: data.parts || [],
		patterns: [
			...( data.patterns || [] ).map( ( item ) => ( {
				...item,
				id: 'registered:' + item.name,
			} ) ),
			...( data.savedPatterns || [] ).map( ( item ) => ( {
				...item,
				id: 'saved:' + item.id,
			} ) ),
		],
	};
}
function rawContent( record ) {
	return typeof record?.content === 'string'
		? record.content
		: record?.content?.raw;
}
function useFrameSource( frame, data, home ) {
	const post = data.posts.find(
		( item ) =>
			item.id === ( frame.source === 'post' ? frame.record : frame.post )
	);
	const collection =
		frame.source === 'post'
			? []
			: sourceRecords( frame.source, data ) || [];
	const record = collection.find(
		( item ) => String( item.id ) === frame.record
	);
	const markup =
		frame.source === 'composition'
			? frame.markup
			: rawContent( frame.source === 'post' ? post : record );
	const blocks = useMemo( () => {
		if ( frame.source === 'block' ) {
			return getBlockPreview( frame.block );
		}
		if ( frame.source === 'style-book' ) {
			return getDefaultPreview();
		}
		return markup === undefined ? [] : parse( markup );
	}, [ frame.source, frame.block, markup ] );
	const missing =
		[ 'pattern', 'template', 'part', 'post' ].includes( frame.source ) &&
		markup === undefined;
	const request = useMemo( () => {
		if ( missing || frame.renderer !== 'frontend' ) {
			return null;
		}
		if ( frame.source === 'url' ) {
			return { url: frame.url || home };
		}
		if ( frame.source === 'post' ) {
			return post?.link ? { url: post.link } : null;
		}
		if ( frame.source === 'template' ) {
			return { url: post?.link || home, template: frame.record };
		}
		return {
			url: post?.link || home,
			fragment: markup ?? serialize( blocks ),
		};
	}, [
		missing,
		frame.renderer,
		frame.source,
		frame.url,
		frame.record,
		post?.link,
		home,
		blocks,
		markup,
	] );
	return {
		blocks,
		request,
		missing,
		context: post ? { postId: post.postId, postType: post.kind } : {},
	};
}
function CompositionEditor( { initial, settings, onApply, onClose } ) {
	const [ blocks, setBlocks ] = useState( initial );
	const editorSettings = useMemo(
		() => ( {
			...settings,
			templateLock: false,
			richEditingEnabled: true,
			isPreviewMode: false,
			__unstableIsPreviewMode: false,
			allowedBlockTypes: true,
		} ),
		[ settings ]
	);
	return (
		<Modal
			title={ __( 'Edit preview composition', 'pigment' ) }
			onRequestClose={ onClose }
			className="pigment-composition-dialog"
		>
			<p>
				{ __(
					'This is a private copy of blocks for this frame. It does not edit a post, pattern or template.',
					'pigment'
				) }
			</p>
			<SlotFillProvider>
				<BlockEditorProvider
					value={ blocks }
					settings={ editorSettings }
					onInput={ setBlocks }
					onChange={ setBlocks }
				>
					<div className="pigment-composition-toolbar">
						<Inserter />
					</div>
					<BlockTools>
						<BlockCanvas height="55vh" styles={ settings.styles } />
					</BlockTools>
				</BlockEditorProvider>
			</SlotFillProvider>
			<Button
				variant="primary"
				onClick={ () => onApply( serialize( blocks ) ) }
			>
				{ __( 'Save composition', 'pigment' ) }
			</Button>
		</Modal>
	);
}
function Frontend( { request, document, onStatus, reload } ) {
	const { preview } = useDispatch( store );
	const [ result, setResult ] = useState( null );
	const [ error, setError ] = useState( '' );
	const [ refresh, setRefresh ] = useState( 0 );
	const key = stableJSON( [ request, document, refresh, reload ] );
	useEffect( () => {
		if ( ! request ) {
			setError( 'This frame has no available front-end URL.' );
			onStatus( 'error' );
			return;
		}
		const controller = new AbortController();
		setError( '' );
		onStatus( 'updating' );
		const timer = setTimeout( async () => {
			try {
				const response = await preview(
					document,
					request,
					controller.signal
				);
				if ( ! controller.signal.aborted && response?.url ) {
					setResult( { url: response.url, key } );
				}
			} catch ( e ) {
				if ( ! controller.signal.aborted ) {
					setError( e.message );
					onStatus( 'error' );
				}
			}
		}, 550 );
		return () => {
			clearTimeout( timer );
			controller.abort();
		};
	}, [ key ] );
	return (
		<>
			{ result && (
				<iframe
					title={ __( 'Front-end preview', 'pigment' ) }
					src={ result.url }
					sandbox="allow-scripts allow-same-origin"
					referrerPolicy="no-referrer"
					onLoad={ () => {
						if ( result.key === key ) {
							onStatus( 'ready' );
						}
					} }
				/>
			) }
			{ error ? (
				<div className="pigment-preview-error">
					<Notice status="error" isDismissible={ false }>
						{ error }
					</Notice>
					<Button onClick={ () => setRefresh( refresh + 1 ) }>
						Retry
					</Button>
				</div>
			) : (
				! result && <Spinner />
			) }
		</>
	);
}
function usePreviewSelection( ref, callback, enabled ) {
	const latest = useRef( callback );
	latest.current = callback;
	useEffect( () => {
		if ( ! enabled || ! ref.current ) {
			return;
		}
		const root = ref.current;
		const cleanups = new Map();
		const listen = ( event ) => {
			let node = event.target;
			// Native BlockPreview disables interaction inside its iframe. Hit-test the
			// underlying block wrappers from the outer preview surface instead.
			if (
				node.ownerDocument === root.ownerDocument &&
				! node.closest?.( '[data-type], [data-pigment-block]' )
			) {
				for ( const iframe of root.querySelectorAll( 'iframe' ) ) {
					const rect = iframe.getBoundingClientRect();
					if (
						event.clientX < rect.left ||
						event.clientX > rect.right ||
						event.clientY < rect.top ||
						event.clientY > rect.bottom ||
						! rect.width ||
						! rect.height
					) {
						continue;
					}
					try {
						const x =
							( ( event.clientX - rect.left ) *
								iframe.clientWidth ) /
							rect.width;
						const y =
							( ( event.clientY - rect.top ) *
								iframe.clientHeight ) /
							rect.height;
						const nodes = [
							...iframe.contentDocument.querySelectorAll(
								'[data-type], [data-pigment-block], h1,h2,h3,h4,h5,h6,a,button,figcaption,cite'
							),
						];
						node =
							nodes.reverse().find( ( item ) => {
								const bounds = item.getBoundingClientRect();
								return (
									x >= bounds.left &&
									x <= bounds.right &&
									y >= bounds.top &&
									y <= bounds.bottom
								);
							} ) || node;
					} catch {
						/* Keep the navigator available for inaccessible frames. */
					}
				}
			}
			const block = node.closest?.( '[data-type], [data-pigment-block]' );
			const name =
				block?.getAttribute( 'data-type' ) ||
				block?.getAttribute( 'data-pigment-block' );
			const element = node
				.closest?.( 'h1,h2,h3,h4,h5,h6,a,button,figcaption,cite' )
				?.tagName.toLowerCase();
			if ( ! name && ! element ) {
				latest.current();
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			const elementName =
				{ a: 'link', figcaption: 'caption' }[ element ] || element;
			latest.current(
				name,
				elementName,
				block?.getAttribute( 'data-block' )
			);
		};
		const attach = () => {
			for ( const [ iframe, cleanup ] of cleanups ) {
				if ( ! root.contains( iframe ) ) {
					cleanup();
					cleanups.delete( iframe );
				}
			}
			for ( const iframe of root.querySelectorAll( 'iframe' ) ) {
				const bind = () => {
					try {
						const doc = iframe.contentDocument;
						if ( doc ) {
							doc.addEventListener( 'click', listen, true );
							return () =>
								doc.removeEventListener(
									'click',
									listen,
									true
								);
						}
					} catch {
						/* Cross-origin pages cannot be inspected. */
					}
				};
				if ( ! cleanups.has( iframe ) ) {
					let remove = bind();
					const reload = () => {
						remove?.();
						remove = bind();
					};
					iframe.addEventListener( 'load', reload );
					cleanups.set( iframe, () => {
						remove?.();
						iframe.removeEventListener( 'load', reload );
					} );
				}
			}
		};
		const observer = new window.MutationObserver( attach );
		observer.observe( root, { subtree: true, childList: true } );
		attach();
		root.addEventListener( 'click', listen, true );
		return () => {
			root.removeEventListener( 'click', listen, true );
			observer.disconnect();
			cleanups.forEach( ( cleanup ) => cleanup() );
		};
	}, [ ref, enabled ] );
}
// BlockPreview already calculates intrinsic content height; measure its normal-flow
// wrapper in unscaled CSS pixels, rather than trying to infer block layout.
function MeasuredBlockPreview( { blocks, context, width, onMeasure } ) {
	const ref = useRef();
	const latest = useRef( onMeasure );
	latest.current = onMeasure;
	useEffect( () => {
		const node = ref.current;
		if ( ! node || ! window.ResizeObserver ) {
			return;
		}
		const measure = () => {
			if ( node.offsetHeight > 0 ) {
				latest.current( node.offsetHeight );
			}
		};
		const observer = new window.ResizeObserver( measure );
		observer.observe( node );
		measure();
		return () => observer.disconnect();
	}, [ width ] );
	return (
		<div ref={ ref } className="pigment-measured-preview">
			<BlockContextProvider value={ context }>
				<BlockPreview blocks={ blocks } viewportWidth={ width } />
			</BlockContextProvider>
		</div>
	);
}
function PreviewFrame( {
	frame,
	scale,
	focus,
	selected,
	data,
	home,
	document,
	reload,
	onSelect,
	onInspect,
	onConfigure,
	onMove,
	onFocus,
	onMeasure,
} ) {
	const { blocks, request, missing, context } = useFrameSource(
		frame,
		data,
		home
	);
	const root = useRef();
	const body = useRef();
	const drag = useRef();
	const [ visible, setVisible ] = useState( focus );
	const [ offset, setOffset ] = useState( null );
	const [ status, setStatus ] = useState( 'updating' );
	useEffect( () => {
		if ( focus ) {
			setVisible( true );
			return;
		}
		const observer = new window.IntersectionObserver(
			( [ entry ] ) => setVisible( entry.isIntersecting ),
			{ rootMargin: '160px' }
		);
		observer.observe( root.current );
		return () => observer.disconnect();
	}, [ focus ] );
	usePreviewSelection(
		body,
		( block, element, clientId ) => {
			onSelect();
			if ( ! block && ! element ) {
				return;
			}
			onInspect(
				frame.id,
				block,
				element,
				uniqueBlockPath( blocks, block, clientId )
			);
		},
		visible
	);
	const width = frame.width * scale;
	const height = frame.height * scale;
	let previewContent;
	if ( ! visible ) {
		previewContent = (
			<div className="pigment-frame-placeholder">
				{ __( 'Preview suspended', 'pigment' ) }
			</div>
		);
	} else if ( missing ) {
		previewContent = (
			<div className="pigment-frame-placeholder">
				{ __(
					'Choose available content in frame settings.',
					'pigment'
				) }
			</div>
		);
	} else if ( frame.renderer === 'frontend' ) {
		previewContent = (
			<Frontend
				request={ request }
				document={ document }
				onStatus={ setStatus }
				reload={ reload }
			/>
		);
	} else if ( ! blocks.length ) {
		previewContent = (
			<div className="pigment-frame-placeholder">
				{ __(
					'Empty preview. Use Edit blocks to add content.',
					'pigment'
				) }
			</div>
		);
	} else {
		previewContent = (
			<MeasuredBlockPreview
				blocks={ blocks }
				context={ context }
				width={ frame.width }
				onMeasure={ onMeasure }
			/>
		);
	}
	return (
		<article
			ref={ root }
			className={
				'pigment-preview-card' + ( selected ? ' is-selected' : '' )
			}
			style={ {
				width,
				...( focus
					? {}
					: {
							position: 'absolute',
							left: ( offset?.x ?? frame.x ) * scale,
							top: ( offset?.y ?? frame.y ) * scale,
						} ),
			} }
		>
			<FrameHeader
				frame={ frame }
				onConfigure={ onConfigure }
				onDoubleClick={ ( event ) => {
					if ( ! event.target.closest( 'button' ) ) {
						onFocus();
					}
				} }
				onPointerDown={ ( event ) => {
					if ( event.target.closest( 'button' ) ) {
						return;
					}
					onSelect();
					if ( focus || event.pointerType === 'touch' ) {
						return;
					}
					event.currentTarget.setPointerCapture( event.pointerId );
					drag.current = { x: event.clientX, y: event.clientY };
				} }
				onPointerMove={ ( event ) => {
					if ( drag.current ) {
						setOffset( {
							x: Math.max(
								0,
								frame.x +
									( event.clientX - drag.current.x ) / scale
							),
							y: Math.max(
								0,
								frame.y +
									( event.clientY - drag.current.y ) / scale
							),
						} );
					}
				} }
				onPointerUp={ () => {
					if ( drag.current && offset ) {
						onMove( offset );
					}
					drag.current = null;
					setOffset( null );
				} }
				onPointerCancel={ () => {
					drag.current = null;
					setOffset( null );
				} }
			/>
			<div
				className="pigment-frame-viewport"
				style={ { height } }
				onPointerDown={ ( event ) => {
					if ( event.pointerType !== 'touch' ) {
						onSelect();
					}
				} }
			>
				<div
					ref={ body }
					className="pigment-frame-render"
					style={ {
						width: frame.width,
						height: frame.height,
						transform: `scale(${ scale })`,
					} }
				>
					{ previewContent }
				</div>
			</div>
			{ frame.renderer === 'frontend' &&
				visible &&
				status === 'updating' && (
					<span className="pigment-frame-updating">
						{ __( 'Updating…', 'pigment' ) }
					</span>
				) }
		</article>
	);
}
function BlockLayer( {
	block,
	path,
	frameId,
	selection,
	blockTypes,
	onInspect,
	expansion,
	onToggle,
} ) {
	const hasChildren = !! block.innerBlocks?.length && path.length < 12;
	const key = path.join( '/' );
	const expanded = !! expansion[ key ];
	const inFrame = selection.type === 'block' && selection.frameId === frameId;
	const active =
		inFrame &&
		sameBlockPath( selection.blockPath, path ) &&
		selection.blockName === block.name;
	const containsSelection =
		inFrame && ! expanded && isPathAncestor( path, selection.blockPath );
	const name =
		blockTypes.find( ( item ) => item.name === block.name )?.title ||
		block.name;
	const icons = {
		'core/heading': 'text',
		'core/paragraph': 'text',
		'core/image': 'image',
		'core/group': 'group',
		'core/columns': 'group',
		'core/column': 'group',
	};
	return (
		<LayerRow
			name={ name }
			icon={ icons[ block.name ] || 'block' }
			nativeIcon={ getBlockType( block.name )?.icon?.src }
			active={ active }
			containsSelection={ containsSelection }
			expanded={ expanded }
			onToggle={ hasChildren ? () => onToggle( key ) : undefined }
			onSelect={ () => onInspect( frameId, block.name, '', path ) }
		>
			{ hasChildren && expanded && (
				<BlockLayers
					blocks={ block.innerBlocks }
					parentPath={ path }
					expansion={ expansion }
					onToggle={ onToggle }
					frameId={ frameId }
					selection={ selection }
					blockTypes={ blockTypes }
					onInspect={ onInspect }
				/>
			) }
		</LayerRow>
	);
}
function BlockLayers( {
	blocks,
	parentPath = [],
	frameId,
	selection,
	blockTypes,
	onInspect,
	expansion,
	onToggle,
} ) {
	return blocks.map( ( block, index ) => (
		<BlockLayer
			key={ index + ':' + block.name }
			block={ block }
			path={ [ ...parentPath, index ] }
			expansion={ expansion }
			onToggle={ onToggle }
			frameId={ frameId }
			selection={ selection }
			blockTypes={ blockTypes }
			onInspect={ onInspect }
		/>
	) );
}
function FrameLayer( {
	frame,
	selection,
	data,
	home,
	blockTypes,
	onSelect,
	onInspect,
} ) {
	const [ expansion, setExpansion ] = useState( {} );
	const expanded = !! expansion[ '' ];
	const toggle = ( key ) =>
		setExpansion( ( current ) => ( {
			...current,
			[ key ]: ! current[ key ],
		} ) );
	const source = useFrameSource( frame, data, home );
	const active = selection.type === 'frame' && selection.frameId === frame.id;
	const hasChildren = source.blocks.length > 0;
	const containsSelection =
		selection.type === 'block' &&
		selection.frameId === frame.id &&
		( ! expanded || ! hasChildren || ! selection.blockPath?.length );
	return (
		<LayerRow
			name={ frame.name }
			icon="frame"
			kind="frame"
			active={ active }
			containsSelection={ containsSelection }
			expanded={ expanded }
			onToggle={ hasChildren ? () => toggle( '' ) : undefined }
			onSelect={ () => onSelect( frame.id ) }
		>
			{ hasChildren && expanded && (
				<BlockLayers
					blocks={ source.blocks }
					expansion={ expansion }
					onToggle={ toggle }
					frameId={ frame.id }
					selection={ selection }
					blockTypes={ blockTypes }
					onInspect={ onInspect }
				/>
			) }
		</LayerRow>
	);
}
export function FrameNavigator( {
	editor,
	bootstrap,
	blockTypes,
	selection,
	onRequest,
	onFrameSelect,
	onInspect,
} ) {
	const canvas = useSelect(
		( select ) => select( canvasStore ).getCanvas( editor.id ),
		[ editor.id ]
	);
	const { change } = useDispatch( canvasStore );
	const content = useContent();
	const data = useMemo(
		() => getContent( content ),
		[
			content.posts,
			content.pages,
			content.templates,
			content.parts,
			content.patterns,
			content.savedPatterns,
		]
	);
	const activate = ( id ) => {
		if ( id !== canvas?.active ) {
			change( editor.id, { type: 'select', id } );
		}
	};
	return (
		<FrameSection
			canAdd={ !! canvas && canvas.frames.length < MAX_FRAMES }
			onAdd={ () => onRequest( { type: 'add' } ) }
		>
			{ !! canvas?.frames.length && (
				<ul className="pigment-frame-list">
					{ canvas?.frames.map( ( frame ) => (
						<FrameLayer
							key={ frame.id }
							frame={ frame }
							selection={ selection }
							data={ data }
							home={ bootstrap.home }
							blockTypes={ blockTypes }
							onSelect={ ( id ) => {
								activate( id );
								onFrameSelect( id );
							} }
							onInspect={ ( id, name, element, path ) => {
								activate( id );
								onInspect( id, name, element, path );
							} }
						/>
					) ) }
				</ul>
			) }
			{ ! canvas?.frames.length && (
				<p className="pigment-layer-empty">
					{ canvas
						? __( 'Add a preview frame to begin.', 'pigment' )
						: __( 'Loading frames…', 'pigment' ) }
				</p>
			) }
		</FrameSection>
	);
}
export function FrameInspector( {
	editor,
	frameId: selectedId,
	onRequest,
	onClear,
	onSelect,
} ) {
	const canvas = useSelect(
		( select ) => select( canvasStore ).getCanvas( editor.id ),
		[ editor.id ]
	);
	const { change } = useDispatch( canvasStore );
	const frame = canvas?.frames.find( ( item ) => item.id === selectedId );
	if ( ! frame ) {
		return (
			<p className="pigment-layer-empty">
				{ __( 'Select or add a frame.', 'pigment' ) }
			</p>
		);
	}
	return (
		<div className="pigment-frame-inspector">
			<strong>{ frame.name }</strong>
			<p className="pigment-muted">
				{
					sourceOptions.find(
						( item ) => item.value === frame.source
					)?.label
				}{ ' ' }
				· { frame.width } px ·{ ' ' }
				{ frame.renderer === 'editor' && frame.heightMode !== 'fixed'
					? __( 'Fit content', 'pigment' )
					: frame.height + ' px' }
			</p>
			<Button
				variant="secondary"
				onClick={ () =>
					onRequest( { type: 'configure', id: frame.id } )
				}
			>
				{ __( 'Frame settings', 'pigment' ) }
			</Button>
			<Button
				variant="secondary"
				disabled={ frame.source === 'url' }
				onClick={ () => onRequest( { type: 'edit', id: frame.id } ) }
			>
				{ __( 'Edit blocks', 'pigment' ) }
			</Button>
			{ frame.renderer === 'frontend' && (
				<Button
					variant="secondary"
					onClick={ () =>
						onRequest( { type: 'refresh', id: frame.id } )
					}
				>
					{ __( 'Refresh preview', 'pigment' ) }
				</Button>
			) }
			<Button
				variant="secondary"
				disabled={ canvas.frames.length >= MAX_FRAMES }
				onClick={ () => {
					const id = createFrameId();
					change( editor.id, {
						type: 'add',
						frame: makeFrame( id, {
							...frame,
							id,
							...nextPosition( canvas.frames, frame.id ),
							name: frame.name + ' copy',
						} ),
					} );
					onSelect( id );
				} }
			>
				{ __( 'Duplicate frame', 'pigment' ) }
			</Button>
			<Button
				isDestructive
				variant="tertiary"
				onClick={ () => {
					change( editor.id, { type: 'remove', id: frame.id } );
					onClear();
				} }
			>
				{ __( 'Remove frame', 'pigment' ) }
			</Button>
			<p className="pigment-muted">
				{ __(
					'Frame changes affect the preview only, not the published website.',
					'pigment'
				) }
			</p>
		</div>
	);
}
function IsolatedBlockPreview( { item, settings, width } ) {
	const simulated = useMemo( () => {
		if ( ! item.state ) {
			return settings;
		}
		try {
			return {
				...settings,
				styles: settings.styles.map( ( style ) => ( {
					...style,
					css: simulatedStateCSS( style.css, item.state ),
				} ) ),
			};
		} catch {
			return null;
		}
	}, [ settings, item.state ] );
	if ( ! simulated || ! item.blocks?.length ) {
		return (
			<p className="pigment-isolate-empty">
				{ __(
					'Preview unavailable. Styles remain editable.',
					'pigment'
				) }
			</p>
		);
	}
	return (
		<BlockEditorProvider
			value={ emptyArray }
			settings={ simulated }
			onInput={ noop }
			onChange={ noop }
		>
			<BlockPreview blocks={ item.blocks } viewportWidth={ width } />
		</BlockEditorProvider>
	);
}

export default function Canvas( {
	editor,
	bootstrap,
	resolved,
	blockTypes,
	selection,
	styleTarget,
	onStyleTarget,
	onInspect,
	onFrameSelect,
	onClear,
	request,
	onRequestHandled,
} ) {
	const { resolve } = useDispatch( store );
	const { change, retry } = useDispatch( canvasStore );
	const { canvas, status, error } = useSelect(
		( select ) => {
			const s = select( canvasStore );
			return {
				canvas: s.getCanvas( editor.id ),
				status: s.getStatus( editor.id ),
				error: s.getError( editor.id ),
			};
		},
		[ editor.id ]
	);
	const content = useContent();
	const data = useMemo(
		() => getContent( content ),
		[
			content.posts,
			content.pages,
			content.templates,
			content.parts,
			content.patterns,
			content.savedPatterns,
		]
	);
	const active = canvas?.frames.find(
		( frame ) => frame.id === canvas.active
	);
	const activeSource = useFrameSource(
		active || emptyFrame,
		data,
		bootstrap.home
	);
	const [ isolate, setIsolate ] = useState( false );
	const [ reloads, setReloads ] = useState( {} );
	const [ confirmReload, setConfirmReload ] = useState( false );
	const [ configuring, setConfiguring ] = useState( null );
	const [ editing, setEditing ] = useState( null );
	const stage = useRef();
	const pan = useRef();
	const [ reveal, setReveal ] = useState( null );
	const [ measurements, setMeasurements ] = useState( {} );
	const renderedFrames = useMemo(
		() =>
			( canvas?.frames || [] ).map( ( frame ) => ( {
				...frame,
				height: frameHeight( frame, measurements[ frame.id ] ),
			} ) ),
		[ canvas, measurements ]
	);
	const [ stageWidth, setStageWidth ] = useState( 700 );
	const zoom = canvas?.zoom;
	const key = stableJSON( editor.document );
	useEffect( () => {
		const controller = new AbortController();
		const timer = setTimeout(
			() => resolve( editor.document, key, controller.signal ),
			180
		);
		return () => {
			clearTimeout( timer );
			controller.abort();
		};
	}, [ key ] );
	useEffect( () => {
		if ( ! stage.current ) {
			return;
		}
		const observer = new window.ResizeObserver( ( [ entry ] ) =>
			setStageWidth( entry.contentRect.width )
		);
		observer.observe( stage.current );
		return () => observer.disconnect();
	}, [ !! canvas ] );
	const settings = useMemo(
		() => ( {
			...window.pigmentSettings,
			isPreviewMode: true,
			__unstableIsPreviewMode: true,
			__experimentalFeatures:
				resolved?.config?.settings || bootstrap.base.settings,
			styles: [
				...( window.pigmentSettings?.styles || [] ),
				{ css: resolved?.css || '' },
			],
		} ),
		[ resolved, bootstrap.base.settings ]
	);
	useEffect( () => {
		if ( ! request || ! canvas ) {
			return;
		}
		if ( request.type === 'add' && canvas.frames.length < MAX_FRAMES ) {
			setConfiguring( {
				add: true,
				frame: makeFrame( createFrameId(), {
					...nextPosition( canvas.frames, canvas.active ),
					name: 'New frame',
					width: 1200,
					...request.patch,
				} ),
			} );
		} else if ( request.type === 'reveal' ) {
			setIsolate( false );
			setReveal( { id: request.id } );
		} else if ( request.id === active?.id ) {
			if ( request.type === 'configure' ) {
				setConfiguring( { frame: active, add: false } );
			}
			if (
				request.type === 'edit' &&
				! activeSource.missing &&
				active.source !== 'url'
			) {
				setEditing( { frame: active, blocks: activeSource.blocks } );
			}
			if ( request.type === 'refresh' ) {
				setReloads( ( current ) => ( {
					...current,
					[ active.id ]: ( current[ active.id ] || 0 ) + 1,
				} ) );
			}
		}
		onRequestHandled();
	}, [ request, !! canvas ] );
	useEffect( () => {
		if ( ! reveal || ! canvas || ! stage.current ) {
			return;
		}
		const frame = renderedFrames.find( ( item ) => item.id === reveal.id );
		if ( ! frame ) {
			setReveal( null );
			return;
		}
		const view = stage.current;
		if ( canvas.mode === 'focus' ) {
			view.scrollTo( 0, 0 );
		} else {
			const scale = zoom / 100;
			view.scrollTo( {
				left: Math.max(
					0,
					( frame.x + frame.width / 2 ) * scale - view.clientWidth / 2
				),
				top: Math.max(
					0,
					( frame.y + frame.height / 2 ) * scale -
						view.clientHeight / 2
				),
				behavior: 'instant',
			} );
		}
		setReveal( null );
	}, [ reveal, canvas, renderedFrames, zoom ] );
	if ( ! canvas ) {
		return (
			<div className="pigment-canvas pigment-loading">
				{ error ? (
					<>
						<Notice status="error">{ error }</Notice>
						<Button onClick={ () => retry( editor.id ) }>
							Retry
						</Button>
					</>
				) : (
					<Spinner />
				) }
			</div>
		);
	}
	const dispatch = ( action ) => change( editor.id, action );
	const focus = ! isolate && canvas.mode === 'focus';
	const scale = focus
		? Math.min(
				1,
				Math.max( 0.1, ( stageWidth - 32 ) / ( active?.width || 768 ) )
			)
		: zoom / 100;
	const newFrame = () =>
		setConfiguring( {
			add: true,
			frame: makeFrame( createFrameId(), {
				...nextPosition( canvas.frames, canvas.active ),
				name: 'New frame',
				width: 1200,
			} ),
		} );
	const update = ( id, patch ) => dispatch( { type: 'update', id, patch } );
	const bounds = {
		width: Math.max(
			stageWidth,
			...canvas.frames.map(
				( frame ) => ( frame.x + frame.width + 100 ) * scale
			)
		),
		height: Math.max(
			600,
			...renderedFrames.map(
				( frame ) => ( frame.y + frame.height + 160 ) * scale
			)
		),
	};
	const selectFrame = ( id ) => {
		if ( id !== canvas.active ) {
			dispatch( { type: 'select', id } );
		}
		onFrameSelect( id );
	};
	const fit = ( selectedOnly = false ) => {
		setIsolate( false );
		if ( ! stage.current ) {
			return;
		}
		const frames =
			selectedOnly && active
				? renderedFrames.filter( ( frame ) => frame.id === active.id )
				: renderedFrames;
		if ( ! frames.length ) {
			return;
		}
		dispatch( { type: 'mode', mode: 'canvas' } );
		dispatch( {
			type: 'zoom',
			zoom: fitViewport( frames, stage.current ),
		} );
		if ( frames.length === 1 ) {
			setReveal( { id: frames[ 0 ].id } );
		} else {
			stage.current.scrollTo( 0, 0 );
		}
	};
	const activeIndex = canvas.frames.findIndex(
		( frame ) => frame.id === canvas.active
	);
	const cycleFrame = ( direction ) => {
		const count = canvas.frames.length;
		if ( count < 2 ) {
			return;
		}
		const frame =
			canvas.frames[ ( activeIndex + direction + count ) % count ];
		selectFrame( frame.id );
		setReveal( { id: frame.id } );
	};
	const shortcuts = ( event ) => {
		if (
			event.target !== event.currentTarget ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		) {
			return;
		}
		if ( event.shiftKey && event.code === 'Digit1' ) {
			event.preventDefault();
			fit();
		} else if ( event.shiftKey && event.code === 'Digit2' && active ) {
			event.preventDefault();
			fit( true );
		} else if ( event.key === 'Escape' ) {
			event.preventDefault();
			onClear();
		} else if (
			! focus &&
			! isolate &&
			[ '+', '=', '-' ].includes( event.key )
		) {
			event.preventDefault();
			dispatch( {
				type: 'zoom',
				zoom: zoom + ( event.key === '-' ? -10 : 10 ),
			} );
		}
	};
	return (
		<section
			className="pigment-canvas"
			aria-label={ __( 'Design canvas', 'pigment' ) }
		>
			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ status === 'load-error'
						? __(
								'The saved canvas must be reloaded. Temporary changes will not be saved; reloading discards them.',
								'pigment'
							)
						: __(
								'Canvas changes could not be saved.',
								'pigment'
							) }{ ' ' }
					{ error }{ ' ' }
					<Button
						variant="secondary"
						onClick={ () => {
							if ( status === 'load-error' ) {
								setConfirmReload( true );
							} else {
								retry( editor.id );
							}
						} }
					>
						{ status === 'load-error'
							? __( 'Reload saved canvas', 'pigment' )
							: __( 'Retry save', 'pigment' ) }
					</Button>
				</Notice>
			) }

			{ /* The named canvas region supports focus, keyboard shortcuts and pointer panning. */ }
			{ /* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */ }
			<div
				ref={ stage }
				tabIndex={ 0 }
				role="region"
				aria-label={ __( 'Preview board', 'pigment' ) }
				onKeyDown={ shortcuts }
				className={
					'pigment-stage is-' + ( isolate ? 'isolate' : canvas.mode )
				}
				onPointerDown={ ( event ) => {
					if ( isolate || event.pointerType === 'touch' ) {
						return;
					}
					if (
						event.target.closest(
							'.pigment-preview-card, button, input, select'
						)
					) {
						return;
					}
					event.currentTarget.focus( { preventScroll: true } );
					onClear();
					if ( focus ) {
						return;
					}
					pan.current = {
						x: event.clientX,
						y: event.clientY,
						left: stage.current.scrollLeft,
						top: stage.current.scrollTop,
					};
					event.currentTarget.setPointerCapture( event.pointerId );
				} }
				onPointerMove={ ( event ) => {
					if ( pan.current ) {
						stage.current.scrollLeft =
							pan.current.left + pan.current.x - event.clientX;
						stage.current.scrollTop =
							pan.current.top + pan.current.y - event.clientY;
					}
				} }
				onPointerUp={ () => {
					pan.current = null;
				} }
				onPointerCancel={ () => {
					pan.current = null;
				} }
			>
				{ ! isolate && ! canvas.frames.length && (
					<div className="pigment-empty-canvas">
						<h2>{ __( 'Start with a frame', 'pigment' ) }</h2>
						<p>
							{ __(
								'Choose blocks, a pattern or an existing page.',
								'pigment'
							) }
						</p>
						<Button variant="primary" onClick={ newFrame }>
							Add frame
						</Button>
					</div>
				) }
				<SlotFillProvider>
					<BlockEditorProvider
						value={ emptyArray }
						settings={ settings }
						onInput={ noop }
						onChange={ noop }
					>
						{ isolate ? (
							<Isolate
								selection={ selection }
								target={ styleTarget }
								schema={ bootstrap.schema }
								blocks={ blockTypes }
								base={ bootstrap.base }
								document={ editor.document }
								onSelect={ onStyleTarget }
								onAdd={
									canvas.frames.length < MAX_FRAMES
										? ( item ) =>
												setConfiguring( {
													add: true,
													frame: makeFrame(
														createFrameId(),
														{
															...nextPosition(
																canvas.frames,
																canvas.active
															),
															name: item.label,
															source: 'composition',
															markup: serialize(
																item.blocks
															),
														}
													),
												} )
										: undefined
								}
								renderPreview={ ( item ) => (
									<IsolatedBlockPreview
										item={ item }
										settings={ settings }
										width={ Math.max(
											240,
											Math.min( 560, stageWidth - 64 )
										) }
									/>
								) }
							/>
						) : (
							<div
								className="pigment-board"
								style={ focus ? {} : bounds }
							>
								{ ( focus
									? renderedFrames.filter(
											( frame ) =>
												frame.id === canvas.active
										)
									: renderedFrames
								).map( ( frame ) => (
									<PreviewFrame
										key={ frame.id }
										frame={ frame }
										selected={
											selection.frameId === frame.id
										}
										focus={ focus }
										scale={ scale }
										data={ data }
										home={ bootstrap.home }
										document={ editor.document }
										reload={ reloads[ frame.id ] || 0 }
										onSelect={ () =>
											selectFrame( frame.id )
										}
										onInspect={ onInspect }
										onConfigure={ () => {
											selectFrame( frame.id );
											setConfiguring( {
												frame: canvas.frames.find(
													( item ) =>
														item.id === frame.id
												),
												add: false,
											} );
										} }
										onMove={ ( patch ) =>
											update( frame.id, patch )
										}
										onMeasure={ ( height ) => {
											if (
												frame.heightMode === 'fixed'
											) {
												return;
											}
											setMeasurements( ( previous ) => {
												const old =
													previous[ frame.id ];
												if (
													old?.width ===
														frame.width &&
													old.height === height
												) {
													return previous;
												}
												return {
													...previous,
													[ frame.id ]: {
														width: frame.width,
														height,
													},
												};
											} );
										} }
										onFocus={ () => {
											selectFrame( frame.id );
											dispatch( {
												type: 'mode',
												mode: 'focus',
											} );
										} }
									/>
								) ) }
							</div>
						) }
					</BlockEditorProvider>
				</SlotFillProvider>
			</div>
			<CanvasToolbar
				canAdd={ canvas.frames.length < MAX_FRAMES }
				focus={ focus }
				isolate={ isolate }
				canIsolate
				frameIndex={ activeIndex }
				frameCount={ canvas.frames.length }
				onCycleFrame={ cycleFrame }
				zoom={ zoom }
				hasSelection={ !! active }
				onAdd={ newFrame }
				onModeChange={ ( mode ) => {
					setIsolate( mode === 'isolate' );
					if ( mode !== 'isolate' ) {
						dispatch( { type: 'mode', mode } );
					}
					stage.current?.scrollTo( 0, 0 );
				} }
				onZoomChange={ ( nextZoom ) =>
					dispatch( { type: 'zoom', zoom: nextZoom } )
				}
				onFit={ fit }
			/>
			{ confirmReload && (
				<Modal
					title={ __( 'Reload saved canvas?', 'pigment' ) }
					onRequestClose={ () => setConfirmReload( false ) }
				>
					<p>
						{ __(
							'Temporary frame changes will be discarded.',
							'pigment'
						) }
					</p>
					<Button
						variant="secondary"
						onClick={ () => setConfirmReload( false ) }
					>
						{ __( 'Cancel', 'pigment' ) }
					</Button>{ ' ' }
					<Button
						variant="primary"
						onClick={ () => {
							setConfirmReload( false );
							retry( editor.id );
						} }
					>
						{ __( 'Reload saved canvas', 'pigment' ) }
					</Button>
				</Modal>
			) }
			{ configuring && (
				<FrameSettings
					adding={ configuring.add }
					frame={ configuring.frame }
					data={ data }
					blockTypes={ blockTypes }
					home={ bootstrap.home }
					onClose={ () => setConfiguring( null ) }
					onApply={ ( frame ) => {
						if ( configuring.add ) {
							setIsolate( false );
							dispatch( { type: 'add', frame } );
							setReveal( { id: frame.id } );
							onFrameSelect( frame.id );
						} else {
							update( frame.id, frame );
						}
						setConfiguring( null );
					} }
				/>
			) }
			{ editing && (
				<CompositionEditor
					initial={ editing.blocks }
					settings={ settings }
					onClose={ () => setEditing( null ) }
					onApply={ ( markup ) => {
						update( editing.frame.id, {
							source: 'composition',
							markup,
						} );
						onFrameSelect( editing.frame.id );
						setEditing( null );
					} }
				/>
			) }
		</section>
	);
}
