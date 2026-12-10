import { FrameHeader, CanvasToolbar, LayerRow, FrameSection } from './ui';
import { useState, useEffect, useMemo, useRef } from '@wordpress/element';
import {
	Button,
	Modal,
	SelectControl,
	TextControl,
	Spinner,
	Notice,
	SlotFillProvider,
} from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { parse, serialize } from '@wordpress/blocks';
// The WordPress package is resolved by dependency extraction in the production build.

import {
	BlockPreview,
	BlockEditorProvider,
	BlockCanvas,
	BlockContextProvider,
	BlockTools,
	Inserter,
} from '@wordpress/block-editor'; // eslint-disable-line import/no-unresolved -- WordPress dependency extraction resolves this installed package.
import { __ } from '@wordpress/i18n';
import { store } from './store';
import { canvasStore } from './canvas-store';
import {
	makeFrame,
	nextPosition,
	MAX_FRAMES,
	fitFrames,
	frameHeight,
} from './frames';
import { stableJSON } from './document';
import { sameBlockPath, isPathAncestor, uniqueBlockPath } from './selection';
import { getDefaultPreview, getBlockPreview } from './block-previews';

const createFrameId = () =>
	globalThis.crypto?.randomUUID?.() ||
	`frame-${ Date.now() }-${ Math.random().toString( 36 ).slice( 2 ) }`;
const query = { context: 'edit', per_page: 100 };
const publishedQuery = { ...query, status: 'publish' };
const title = ( item ) =>
	item.title?.raw ||
	item.title?.rendered ||
	( typeof item.title === 'string' ? item.title : '' ) ||
	item.name ||
	item.slug ||
	String( item.id );
const emptyFrame = makeFrame( 'empty' );
const emptyArray = [];
const noop = () => {};
const options = ( items ) => [
	{ label: __( 'Choose…', 'wpigma' ), value: '' },
	...items.map( ( item ) => ( {
		label: title( item ),
		value: String( item.id ),
	} ) ),
];
const sourceOptions = [
	{ value: 'style-book', label: __( 'Style book', 'wpigma' ) },
	{ value: 'block', label: __( 'Individual block', 'wpigma' ) },
	{ value: 'composition', label: __( 'Custom block composition', 'wpigma' ) },
	{ value: 'pattern', label: __( 'Pattern', 'wpigma' ) },
	{ value: 'template', label: __( 'Template', 'wpigma' ) },
	{ value: 'part', label: __( 'Template part', 'wpigma' ) },
	{ value: 'post', label: __( 'Post or page', 'wpigma' ) },
	{ value: 'url', label: __( 'Site URL', 'wpigma' ) },
];
function sourceRecords( source, data ) {
	const collections = {
		post: data.posts,
		template: data.templates,
		part: data.parts,
		pattern: data.patterns,
	};
	return collections[ source ] || null;
}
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
				window.wpigmaSettings?.__experimentalBlockPatterns ||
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
function FrameSettings( {
	frame,
	adding,
	data,
	blockTypes,
	home,
	onApply,
	onClose,
} ) {
	const [ draft, setDraft ] = useState( frame );
	const [ search, setSearch ] = useState( '' );
	const match = ( label, selected ) =>
		selected ||
		String( label ).toLowerCase().includes( search.trim().toLowerCase() );
	const update = ( patch ) =>
		setDraft( ( current ) => ( { ...current, ...patch } ) );
	const records = sourceRecords( draft.source, data );
	return (
		<Modal
			title={
				adding
					? __( 'Add frame', 'wpigma' )
					: __( 'Edit frame', 'wpigma' )
			}
			onRequestClose={ onClose }
			className="wpigma-frame-dialog"
		>
			<TextControl
				label={ __( 'Name', 'wpigma' ) }
				value={ draft.name }
				onChange={ ( name ) => update( { name } ) }
			/>
			<SelectControl
				label={ __( 'Source', 'wpigma' ) }
				value={ draft.source }
				options={ sourceOptions }
				onChange={ ( source ) => {
					setSearch( '' );
					update( {
						source,
						record: '',
						renderer:
							source === 'url' ? 'frontend' : draft.renderer,
					} );
				} }
			/>
			{ ( draft.source === 'block' || records ) && (
				<TextControl
					label={ __( 'Search content', 'wpigma' ) }
					value={ search }
					onChange={ setSearch }
				/>
			) }
			{ draft.source === 'block' && (
				<SelectControl
					label={ __( 'Block', 'wpigma' ) }
					value={ draft.block }
					options={ blockTypes
						.filter( ( item ) =>
							match(
								item.title || item.name,
								item.name === draft.block
							)
						)
						.map( ( item ) => ( {
							label: item.title || item.name,
							value: item.name,
						} ) ) }
					onChange={ ( block ) => update( { block } ) }
				/>
			) }
			{ records && (
				<SelectControl
					label={ __( 'Content', 'wpigma' ) }
					value={ draft.record }
					options={ options(
						records.filter( ( item ) =>
							match(
								title( item ),
								String( item.id ) === draft.record
							)
						)
					) }
					onChange={ ( record ) =>
						update( {
							record,
							name: title(
								records.find(
									( item ) => String( item.id ) === record
								) || draft
							),
						} )
					}
				/>
			) }
			{ [
				'template',
				'part',
				'composition',
				'pattern',
				'block',
			].includes( draft.source ) && (
				<SelectControl
					label={ __( 'Post context (optional)', 'wpigma' ) }
					value={ draft.post }
					options={ options( data.posts ) }
					onChange={ ( post ) => update( { post } ) }
				/>
			) }
			{ draft.source === 'url' && (
				<TextControl
					label={ __( 'Same-site URL', 'wpigma' ) }
					value={ draft.url || home }
					onChange={ ( url ) => update( { url } ) }
				/>
			) }
			<div
				className="wpigma-frame-viewport-presets"
				role="group"
				aria-label={ __( 'Viewport presets', 'wpigma' ) }
			>
				{ [
					[ 390, __( 'Mobile', 'wpigma' ) ],
					[ 768, __( 'Tablet', 'wpigma' ) ],
					[ 1200, __( 'Desktop', 'wpigma' ) ],
				].map( ( [ width, label ] ) => (
					<Button
						key={ width }
						variant={
							Number( draft.width ) === width
								? 'primary'
								: 'secondary'
						}
						onClick={ () => update( { width } ) }
					>
						{ label }
					</Button>
				) ) }
			</div>
			<TextControl
				type="number"
				min={ 240 }
				max={ 1920 }
				label={ __( 'Viewport width (px)', 'wpigma' ) }
				value={ String( draft.width ) }
				onChange={ ( width ) => update( { width } ) }
				help={ __(
					'The theme and blocks lay themselves out within this width.',
					'wpigma'
				) }
			/>
			{ draft.source !== 'url' && (
				<SelectControl
					label={ __( 'Editor preview height', 'wpigma' ) }
					value={ draft.heightMode }
					options={ [
						{ value: 'auto', label: __( 'Fit content', 'wpigma' ) },
						{
							value: 'fixed',
							label: __( 'Fixed viewport', 'wpigma' ),
						},
					] }
					onChange={ ( heightMode ) => update( { heightMode } ) }
				/>
			) }
			{ ( draft.heightMode === 'fixed' ||
				draft.source === 'url' ||
				draft.renderer === 'frontend' ) && (
				<TextControl
					type="number"
					min={ 120 }
					max={ 2400 }
					label={ __( 'Viewport height (px)', 'wpigma' ) }
					value={ String( draft.height ) }
					onChange={ ( height ) => update( { height } ) }
				/>
			) }
			<p className="wpigma-muted">
				{ __(
					'Editor previews can fit their rendered content. Front-end previews use a fixed viewport height to preserve browser layout.',
					'wpigma'
				) }
			</p>
			<p className="wpigma-muted">
				{ __(
					'Frame content and viewport are independent of the live site. URL previews are front-end only.',
					'wpigma'
				) }
			</p>
			<Button
				variant="primary"
				disabled={
					! draft.name.trim() || ( !! records && ! draft.record )
				}
				onClick={ () => onApply( draft ) }
			>
				{ adding
					? __( 'Add frame', 'wpigma' )
					: __( 'Save changes', 'wpigma' ) }
			</Button>
		</Modal>
	);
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
			title={ __( 'Edit preview composition', 'wpigma' ) }
			onRequestClose={ onClose }
			className="wpigma-composition-dialog"
		>
			<p>
				{ __(
					'This is a private copy of blocks for this frame. It does not edit a post, pattern or template.',
					'wpigma'
				) }
			</p>
			<SlotFillProvider>
				<BlockEditorProvider
					value={ blocks }
					settings={ editorSettings }
					onInput={ setBlocks }
					onChange={ setBlocks }
				>
					<div className="wpigma-composition-toolbar">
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
				{ __( 'Save composition', 'wpigma' ) }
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
					title={ __( 'Front-end preview', 'wpigma' ) }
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
				<div className="wpigma-preview-error">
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
				! node.closest?.( '[data-type], [data-wpigma-block]' )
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
								'[data-type], [data-wpigma-block], h1,h2,h3,h4,h5,h6,a,button,figcaption,cite'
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
			const block = node.closest?.( '[data-type], [data-wpigma-block]' );
			const name =
				block?.getAttribute( 'data-type' ) ||
				block?.getAttribute( 'data-wpigma-block' );
			const element = node
				.closest?.( 'h1,h2,h3,h4,h5,h6,a,button,figcaption,cite' )
				?.tagName.toLowerCase();
			if ( ! name && ! element ) {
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
		<div ref={ ref } className="wpigma-measured-preview">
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
	onToggleRenderer,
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
			<div className="wpigma-frame-placeholder">
				{ __( 'Preview suspended', 'wpigma' ) }
			</div>
		);
	} else if ( missing ) {
		previewContent = (
			<div className="wpigma-frame-placeholder">
				{ __(
					'Choose available content in frame settings.',
					'wpigma'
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
			<div className="wpigma-frame-placeholder">
				{ __(
					'Empty preview. Use Edit blocks to add content.',
					'wpigma'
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
				'wpigma-preview-card' + ( selected ? ' is-selected' : '' )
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
				onToggleRenderer={ onToggleRenderer }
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
					if ( focus ) {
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
				className="wpigma-frame-viewport"
				style={ { height } }
				onPointerDown={ onSelect }
			>
				<div
					ref={ body }
					className="wpigma-frame-render"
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
					<span className="wpigma-frame-updating">
						{ __( 'Updating…', 'wpigma' ) }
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
} ) {
	const hasChildren = !! block.innerBlocks?.length && path.length < 12;
	const [ expanded, setExpanded ] = useState( path.length === 1 );
	const inFrame = selection.type === 'block' && selection.frameId === frameId;
	const active =
		inFrame &&
		sameBlockPath( selection.blockPath, path ) &&
		selection.blockName === block.name;
	const containsSelection =
		inFrame && isPathAncestor( path, selection.blockPath );
	useEffect( () => {
		if ( containsSelection ) {
			setExpanded( true );
		}
	}, [ containsSelection ] );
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
		<li>
			<LayerRow
				name={ name }
				icon={ icons[ block.name ] || 'block' }
				active={ active }
				containsSelection={ containsSelection }
				expanded={ expanded }
				onToggle={
					hasChildren ? () => setExpanded( ! expanded ) : undefined
				}
				onSelect={ () => onInspect( frameId, block.name, '', path ) }
			/>
			{ hasChildren && expanded && (
				<BlockLayers
					blocks={ block.innerBlocks }
					parentPath={ path }
					frameId={ frameId }
					selection={ selection }
					blockTypes={ blockTypes }
					onInspect={ onInspect }
				/>
			) }
		</li>
	);
}
function BlockLayers( {
	blocks,
	parentPath = [],
	frameId,
	selection,
	blockTypes,
	onInspect,
} ) {
	return (
		<ul className="wpigma-layer-tree">
			{ blocks.map( ( block, index ) => (
				<BlockLayer
					key={ index + ':' + block.name }
					block={ block }
					path={ [ ...parentPath, index ] }
					frameId={ frameId }
					selection={ selection }
					blockTypes={ blockTypes }
					onInspect={ onInspect }
				/>
			) ) }
		</ul>
	);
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
	const [ expanded, setExpanded ] = useState( true );
	const source = useFrameSource( frame, data, home );
	const active = selection.type === 'frame' && selection.frameId === frame.id;
	const containsSelection =
		selection.type === 'block' && selection.frameId === frame.id;
	useEffect( () => {
		if ( containsSelection ) {
			setExpanded( true );
		}
	}, [ containsSelection ] );
	return (
		<div className="wpigma-frame-layer">
			<LayerRow
				name={ frame.name }
				icon="frame"
				kind="frame"
				active={ active }
				containsSelection={ containsSelection }
				expanded={ expanded }
				onToggle={ () => setExpanded( ! expanded ) }
				onSelect={ () => onSelect( frame.id ) }
			/>
			{ expanded &&
				( source.blocks.length ? (
					<BlockLayers
						blocks={ source.blocks }
						frameId={ frame.id }
						selection={ selection }
						blockTypes={ blockTypes }
						onInspect={ onInspect }
					/>
				) : (
					<p className="wpigma-layer-empty">
						{ __(
							'No block structure available for this preview.',
							'wpigma'
						) }
					</p>
				) ) }
		</div>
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
			count={ canvas?.frames.length }
			canAdd={ !! canvas && canvas.frames.length < MAX_FRAMES }
			onAdd={ () => onRequest( { type: 'add' } ) }
		>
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
			{ ! canvas?.frames.length && (
				<p className="wpigma-layer-empty">
					{ canvas
						? __( 'Add a preview frame to begin.', 'wpigma' )
						: __( 'Loading frames…', 'wpigma' ) }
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
			<p className="wpigma-layer-empty">
				{ __( 'Select or add a frame.', 'wpigma' ) }
			</p>
		);
	}
	return (
		<div className="wpigma-frame-inspector">
			<strong>{ frame.name }</strong>
			<p className="wpigma-muted">
				{
					sourceOptions.find(
						( item ) => item.value === frame.source
					)?.label
				}{ ' ' }
				· { frame.width } px ·{ ' ' }
				{ frame.renderer === 'editor' && frame.heightMode !== 'fixed'
					? __( 'Fit content', 'wpigma' )
					: frame.height + ' px' }
			</p>
			<Button
				variant="secondary"
				onClick={ () =>
					onRequest( { type: 'configure', id: frame.id } )
				}
			>
				{ __( 'Frame settings', 'wpigma' ) }
			</Button>
			<Button
				variant="secondary"
				disabled={ frame.source === 'url' }
				onClick={ () => onRequest( { type: 'edit', id: frame.id } ) }
			>
				{ __( 'Edit blocks', 'wpigma' ) }
			</Button>
			{ frame.renderer === 'frontend' && (
				<Button
					variant="secondary"
					onClick={ () =>
						onRequest( { type: 'refresh', id: frame.id } )
					}
				>
					{ __( 'Refresh preview', 'wpigma' ) }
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
				{ __( 'Duplicate frame', 'wpigma' ) }
			</Button>
			<Button
				isDestructive
				variant="tertiary"
				onClick={ () => {
					change( editor.id, { type: 'remove', id: frame.id } );
					onClear();
				} }
			>
				{ __( 'Remove frame', 'wpigma' ) }
			</Button>
			<p className="wpigma-muted">
				{ __(
					'Frame changes affect the preview only, not the published website.',
					'wpigma'
				) }
			</p>
		</div>
	);
}
export default function Canvas( {
	editor,
	bootstrap,
	resolved,
	blockTypes,
	selection,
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
			...window.wpigmaSettings,
			isPreviewMode: true,
			__unstableIsPreviewMode: true,
			__experimentalFeatures:
				resolved?.config?.settings || bootstrap.base.settings,
			styles: [
				...( window.wpigmaSettings?.styles || [] ),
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
			const scale = canvas.zoom / 100;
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
	}, [ reveal, canvas, renderedFrames ] );
	if ( ! canvas ) {
		return (
			<div className="wpigma-canvas wpigma-loading">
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
	const focus = canvas.mode === 'focus';
	const scale = focus
		? Math.min(
				1,
				Math.max( 0.1, ( stageWidth - 32 ) / ( active?.width || 768 ) )
			)
		: canvas.zoom / 100;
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
		const zoom = fitFrames(
			frames,
			stage.current.clientWidth,
			stage.current.clientHeight
		);
		dispatch( { type: 'zoom', zoom } );
		if ( frames.length === 1 ) {
			setReveal( { id: frames[ 0 ].id } );
		} else {
			stage.current.scrollTo( 0, 0 );
		}
	};
	let saveStatus = __( 'Resolving styles…', 'wpigma' );
	if ( status === 'load-error' || status === 'error' ) {
		saveStatus = __( 'Not saved', 'wpigma' );
	} else if ( status === 'saving' ) {
		saveStatus = __( 'Saving…', 'wpigma' );
	} else if ( resolved?.key === key ) {
		saveStatus = __( 'Saved', 'wpigma' );
	}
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
		} else if ( ! focus && [ '+', '=', '-' ].includes( event.key ) ) {
			event.preventDefault();
			dispatch( {
				type: 'zoom',
				zoom: canvas.zoom + ( event.key === '-' ? -10 : 10 ),
			} );
		}
	};
	return (
		<section
			className="wpigma-canvas"
			aria-label={ __( 'Design canvas', 'wpigma' ) }
		>
			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ status === 'load-error'
						? __(
								'Saved canvas could not be loaded. You can use a temporary canvas, but it will not be saved. Reloading discards temporary frame changes.',
								'wpigma'
							)
						: __(
								'Canvas changes could not be saved.',
								'wpigma'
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
							? __( 'Reload saved canvas', 'wpigma' )
							: __( 'Retry save', 'wpigma' ) }
					</Button>
				</Notice>
			) }

			{ /* The named canvas region supports focus, keyboard shortcuts and pointer panning. */ }
			{ /* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */ }
			<div
				ref={ stage }
				tabIndex={ 0 }
				role="region"
				aria-label={ __( 'Preview board', 'wpigma' ) }
				onKeyDown={ shortcuts }
				className={
					'wpigma-stage ' + ( focus ? 'is-focus' : 'is-canvas' )
				}
				onPointerDown={ ( event ) => {
					if (
						event.target.closest(
							'.wpigma-preview-card, button, input, select'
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
				{ ! canvas.frames.length && (
					<div className="wpigma-empty-canvas">
						<h2>{ __( 'Start with a frame', 'wpigma' ) }</h2>
						<p>
							{ __(
								'Choose blocks, a pattern or an existing page.',
								'wpigma'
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
						<div
							className="wpigma-board"
							style={ focus ? {} : bounds }
						>
							{ ( focus
								? renderedFrames.filter(
										( frame ) => frame.id === canvas.active
									)
								: renderedFrames
							).map( ( frame ) => (
								<PreviewFrame
									key={ frame.id }
									frame={ frame }
									selected={ selection.frameId === frame.id }
									focus={ focus }
									scale={ scale }
									data={ data }
									home={ bootstrap.home }
									document={ editor.document }
									reload={ reloads[ frame.id ] || 0 }
									onSelect={ () => selectFrame( frame.id ) }
									onInspect={ onInspect }
									onConfigure={ () => {
										selectFrame( frame.id );
										setConfiguring( {
											frame: canvas.frames.find(
												( item ) => item.id === frame.id
											),
											add: false,
										} );
									} }
									onMove={ ( patch ) =>
										update( frame.id, patch )
									}
									onToggleRenderer={ () =>
										update( frame.id, {
											renderer:
												frame.renderer === 'editor'
													? 'frontend'
													: 'editor',
										} )
									}
									onMeasure={ ( height ) => {
										if ( frame.heightMode === 'fixed' ) {
											return;
										}
										setMeasurements( ( previous ) => {
											const old = previous[ frame.id ];
											if (
												old?.width === frame.width &&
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
					</BlockEditorProvider>
				</SlotFillProvider>
			</div>
			<CanvasToolbar
				canAdd={ canvas.frames.length < MAX_FRAMES }
				focus={ focus }
				zoom={ canvas.zoom }
				hasSelection={ !! active }
				onAdd={ newFrame }
				onModeChange={ ( mode ) => dispatch( { type: 'mode', mode } ) }
				onZoomChange={ ( zoom ) => dispatch( { type: 'zoom', zoom } ) }
				onFit={ fit }
			/>
			<div className="wpigma-canvas-footer">
				<span role="status">{ saveStatus } · </span>
				{ canvas.frames.length } / { MAX_FRAMES }{ ' ' }
				{ __(
					'frames · All previews share the same draft design. Drag frame headers or the canvas background.',
					'wpigma'
				) }
			</div>
			{ confirmReload && (
				<Modal
					title={ __( 'Reload saved canvas?', 'wpigma' ) }
					onRequestClose={ () => setConfirmReload( false ) }
				>
					<p>
						{ __(
							'Temporary frame changes will be discarded.',
							'wpigma'
						) }
					</p>
					<Button
						variant="secondary"
						onClick={ () => setConfirmReload( false ) }
					>
						{ __( 'Cancel', 'wpigma' ) }
					</Button>{ ' ' }
					<Button
						variant="primary"
						onClick={ () => {
							setConfirmReload( false );
							retry( editor.id );
						} }
					>
						{ __( 'Reload saved canvas', 'wpigma' ) }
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
