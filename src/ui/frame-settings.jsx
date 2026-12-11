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
	{ label: __( 'Choose…', 'wpigma' ), value: '' },
	...items.map( ( item ) => ( {
		label: title( item ),
		value: String( item.id ),
	} ) ),
];
export const sourceOptions = [
	{ value: 'style-book', label: __( 'Style book', 'wpigma' ) },
	{ value: 'block', label: __( 'Individual block', 'wpigma' ) },
	{ value: 'composition', label: __( 'Custom block composition', 'wpigma' ) },
	{ value: 'pattern', label: __( 'Pattern', 'wpigma' ) },
	{ value: 'template', label: __( 'Template', 'wpigma' ) },
	{ value: 'part', label: __( 'Template part', 'wpigma' ) },
	{ value: 'post', label: __( 'Post or page', 'wpigma' ) },
	{ value: 'url', label: __( 'Site URL', 'wpigma' ) },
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
	const [ draft, setDraft ] = useState( frame );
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
					update( {
						source,
						record: '',
						renderer:
							source === 'url' ? 'frontend' : draft.renderer,
					} );
				} }
			/>
			{ draft.source === 'block' && (
				<SearchSelect
					key="block"
					label={ __( 'Block', 'wpigma' ) }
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
					label={ __( 'Content', 'wpigma' ) }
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
					label={ __( 'Post context (optional)', 'wpigma' ) }
					value={ draft.post }
					options={ options( data.posts ).filter(
						( item ) => item.value
					) }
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
