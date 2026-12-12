import { useState } from '@wordpress/element';
import {
	Button,
	Modal,
	SelectControl,
	TextControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { SearchSelect } from './native';

export const title = ( item ) =>
	item.title?.raw ||
	item.title?.rendered ||
	( typeof item.title === 'string' ? item.title : '' ) ||
	item.name ||
	item.slug ||
	String( item.id );
const options = ( items ) => [
	{ label: __( 'Choose…', 'pigment' ), value: '' },
	...items.map( ( item ) => ( {
		label: title( item ),
		value: String( item.id ),
	} ) ),
];
export const sourceOptions = [
	{ value: 'style-book', label: __( 'Style book', 'pigment' ) },
	{ value: 'block', label: __( 'Individual block', 'pigment' ) },
	{
		value: 'composition',
		label: __( 'Custom block composition', 'pigment' ),
	},
	{ value: 'pattern', label: __( 'Pattern', 'pigment' ) },
	{ value: 'template', label: __( 'Template', 'pigment' ) },
	{ value: 'part', label: __( 'Template part', 'pigment' ) },
	{ value: 'post', label: __( 'Post or page', 'pigment' ) },
	{ value: 'url', label: __( 'Site URL', 'pigment' ) },
];
export function sourceRecords( source, data ) {
	const collections = {
		post: data.posts,
		template: data.templates,
		part: data.parts,
		pattern: data.patterns,
	};
	return collections[ source ] || null;
}
export function FrameSettings( {
	frame,
	adding,
	data,
	blockTypes,
	home,
	onApply,
	onClose,
} ) {
	const [ draft, setDraft ] = useState( () => ( {
		...frame,
		renderer: frame.source === 'url' ? 'frontend' : frame.renderer,
	} ) );
	const update = ( patch ) =>
		setDraft( ( current ) => ( { ...current, ...patch } ) );
	const records = sourceRecords( draft.source, data );
	return (
		<Modal
			title={
				adding
					? __( 'Add frame', 'pigment' )
					: __( 'Edit frame', 'pigment' )
			}
			onRequestClose={ onClose }
			className="pigment-frame-dialog"
		>
			<TextControl
				label={ __( 'Name', 'pigment' ) }
				value={ draft.name }
				onChange={ ( name ) => update( { name } ) }
			/>
			<SelectControl
				label={ __( 'Source', 'pigment' ) }
				value={ draft.source }
				options={ sourceOptions }
				onChange={ ( source ) => {
					update( {
						source,
						record: '',
						renderer:
							source === 'url' ? 'frontend' : draft.renderer,
					} );
				} }
			/>
			{ draft.source !== 'url' && (
				<div
					className="pigment-renderer-switch"
					role="group"
					aria-label={ __( 'Preview renderer', 'pigment' ) }
					data-renderer={ draft.renderer }
				>
					<span
						className="pigment-renderer-indicator"
						aria-hidden="true"
					/>
					{ [
						[ 'editor', __( 'Editor', 'pigment' ) ],
						[ 'frontend', __( 'Front end', 'pigment' ) ],
					].map( ( [ renderer, label ] ) => (
						<Button
							key={ renderer }
							className="pigment-renderer-option"
							aria-pressed={ draft.renderer === renderer }
							onClick={ () => update( { renderer } ) }
						>
							{ label }
						</Button>
					) ) }
				</div>
			) }
			{ draft.source === 'block' && (
				<SearchSelect
					key="block"
					label={ __( 'Block', 'pigment' ) }
					value={ draft.block }
					options={ blockTypes.map( ( item ) => ( {
						label: item.title || item.name,
						value: item.name,
					} ) ) }
					onChange={ ( block ) => update( { block } ) }
				/>
			) }
			{ records && (
				<SearchSelect
					key={ draft.source }
					label={ __( 'Content', 'pigment' ) }
					value={ draft.record }
					options={ options( records ).filter(
						( item ) => item.value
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
				<SearchSelect
					allowReset
					label={ __( 'Post context (optional)', 'pigment' ) }
					value={ draft.post }
					options={ options( data.posts ).filter(
						( item ) => item.value
					) }
					onChange={ ( post ) => update( { post } ) }
				/>
			) }
			{ draft.source === 'url' && (
				<TextControl
					label={ __( 'Same-site URL', 'pigment' ) }
					value={ draft.url || home }
					onChange={ ( url ) => update( { url } ) }
				/>
			) }
			<div
				className="pigment-frame-viewport-presets"
				role="group"
				aria-label={ __( 'Viewport presets', 'pigment' ) }
			>
				{ [
					[ 390, __( 'Mobile', 'pigment' ) ],
					[ 768, __( 'Tablet', 'pigment' ) ],
					[ 1200, __( 'Desktop', 'pigment' ) ],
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
				label={ __( 'Viewport width (px)', 'pigment' ) }
				value={ String( draft.width ) }
				onChange={ ( width ) => update( { width } ) }
				help={ __(
					'The theme and blocks lay themselves out within this width.',
					'pigment'
				) }
			/>
			{ draft.source !== 'url' && (
				<SelectControl
					label={ __( 'Editor preview height', 'pigment' ) }
					value={ draft.heightMode }
					options={ [
						{
							value: 'auto',
							label: __( 'Fit content', 'pigment' ),
						},
						{
							value: 'fixed',
							label: __( 'Fixed viewport', 'pigment' ),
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
					label={ __( 'Viewport height (px)', 'pigment' ) }
					value={ String( draft.height ) }
					onChange={ ( height ) => update( { height } ) }
				/>
			) }
			<p className="pigment-muted">
				{ __(
					'Editor previews can fit their rendered content. Front-end previews use a fixed viewport height to preserve browser layout.',
					'pigment'
				) }
			</p>
			<p className="pigment-muted">
				{ __(
					'Frame content and viewport are independent of the live site. URL previews are front-end only.',
					'pigment'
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
					? __( 'Add frame', 'pigment' )
					: __( 'Save changes', 'pigment' ) }
			</Button>
		</Modal>
	);
}
