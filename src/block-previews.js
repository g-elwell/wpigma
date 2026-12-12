import {
	createBlock,
	getBlockFromExample,
	store as blocksStore,
} from '@wordpress/blocks';
import { select } from '@wordpress/data';
import { __ } from '@wordpress/i18n';

/**
 * Create a default block preview
 *
 * @return {Array<Object>} Array of blocks
 */
export function getDefaultPreview() {
	return [
		createBlock( 'core/group', { layout: { type: 'constrained' } }, [
			createBlock( 'core/heading', {
				content: __( 'Heading 1', 'pigment' ),
				level: 1,
			} ),
			createBlock( 'core/heading', {
				content: __( 'Heading 2', 'pigment' ),
				level: 2,
			} ),
			createBlock( 'core/heading', {
				content: __( 'Heading 3', 'pigment' ),
				level: 3,
			} ),
			createBlock( 'core/heading', {
				content: __( 'Heading 4', 'pigment' ),
				level: 4,
			} ),
			createBlock( 'core/heading', {
				content: __( 'Heading 5', 'pigment' ),
				level: 5,
			} ),
			createBlock( 'core/heading', {
				content: __( 'Heading 6', 'pigment' ),
				level: 6,
			} ),
			createBlock( 'core/paragraph', {
				content: __(
					'A paragraph of body text with <strong>bold text</strong>, <em>emphasis</em> and <a href="#">an example link</a>. The quick brown fox jumps over the lazy dog.',
					'pigment'
				),
			} ),
			createBlock( 'core/buttons', {}, [
				createBlock( 'core/button', {
					text: __( 'Primary action', 'pigment' ),
					url: '#',
				} ),
				createBlock( 'core/button', {
					text: __( 'Secondary action', 'pigment' ),
					url: '#',
					className: 'is-style-outline',
				} ),
			] ),
			createBlock( 'core/list', {}, [
				createBlock( 'core/list-item', {
					content: __( 'First unordered item', 'pigment' ),
				} ),
				createBlock( 'core/list-item', {
					content: __( 'Second unordered item', 'pigment' ),
				} ),
			] ),
			createBlock( 'core/list', { ordered: true }, [
				createBlock( 'core/list-item', {
					content: __( 'First ordered item', 'pigment' ),
				} ),
				createBlock( 'core/list-item', {
					content: __( 'Second ordered item', 'pigment' ),
				} ),
			] ),
			createBlock(
				'core/quote',
				{ citation: __( 'Example citation', 'pigment' ) },
				[
					createBlock( 'core/paragraph', {
						content: __(
							'Design is a way to communicate.',
							'pigment'
						),
					} ),
				]
			),
			createBlock( 'core/separator' ),
		] ),
	];
}

/**
 * Create a block preview specific to heading blocks
 *
 * @return {Array<Object>} Array of blocks
 */
export function getHeadingPreview() {
	return [
		createBlock( 'core/heading', {
			content: __( 'Code Is Poetry' ),
			level: 1,
		} ),
		createBlock( 'core/heading', {
			content: __( 'Code Is Poetry' ),
			level: 2,
		} ),
		createBlock( 'core/heading', {
			content: __( 'Code Is Poetry' ),
			level: 3,
		} ),
		createBlock( 'core/heading', {
			content: __( 'Code Is Poetry' ),
			level: 4,
		} ),
		createBlock( 'core/heading', {
			content: __( 'Code Is Poetry' ),
			level: 5,
		} ),
	];
}

/**
 * Create a block preview based on a block name
 * Uses the block example defined during block registration or the heading preview for core/heading blocks
 *
 * @param {string} blockName
 * @return {Object} Block object
 */
export function getBlockPreview( blockName ) {
	if ( blockName === 'core/heading' ) {
		return getHeadingPreview();
	}

	const { getBlockType } = select( blocksStore );
	const block = getBlockType( blockName );

	if ( block?.example ) {
		return [ getBlockFromExample( block.name, block.example ) ];
	}

	let preview;
	try {
		preview = [ createBlock( blockName ) ];
	} catch {
		preview = [];
	}
	return preview;
}

/**
 * Create a block preview based on an element name
 *
 * @param {string} elementName
 *
 * @return {Array<Object>|null} Array of blocks or null if no preview available
 */
export function getElementPreview( elementName ) {
	switch ( elementName ) {
		case 'button':
			return getBlockPreview( 'core/button' );
		case 'link':
			return [
				createBlock( 'core/paragraph', {
					content:
						'In a village of La Mancha, <a href="#">the name of which</a> I have no desire to call to mind, there lived not long since one of those gentlemen that keep a lance in the lance-rack, an old  <a href="#">buckler</a>, a lean hack, and a  <a href="#">greyhound</a> for coursing.',
				} ),
			];
		case 'heading':
		case 'h1':
		case 'h2':
		case 'h3':
		case 'h4':
		case 'h5':
		case 'h6':
			return getHeadingPreview();
		case 'caption':
			return getBlockPreview( 'core/image' );
		case 'cite':
			return getBlockPreview( 'core/quote' );
		default:
			return null;
	}
}
