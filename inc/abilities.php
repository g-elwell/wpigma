<?php
/**
 * WordPress-native server abilities for style discovery and draft authoring.
 *
 * @package wpigma
 */
namespace WPigma;

use WP_Error;
use WP_Theme_JSON_Resolver;

/** Register the design ability category. */
function register_ability_category(): void {
	wp_register_ability_category( 'wpigma-design', array(
		'label' => __( 'WordPress design', 'wpigma' ),
		'description' => __( 'Inspect native styles and safely edit unpublished style drafts.', 'wpigma' ),
	) );
}

/** Match the existing REST controller's access policy. */
function design_ability_permissions(): bool {
	return current_user_can( 'edit_theme_options' ) && wp_is_block_theme();
}

/** Read only: the actual user layer and independently resolved configuration. */
function ability_get_styles( array $input ) {
	$id = $input['draftId'] ?? 0;
	$design = $id ? get_design( $id ) : live_design();
	if ( is_wp_error( $design ) ) {
		return $design;
	}
	$document = parse_document( $design['document'] );
	if ( is_wp_error( $document ) ) {
		return $document;
	}
	$resolved = resolve_design( $document );
	return array(
		'target' => $id ? 'draft' : 'published',
		'id' => (int) $design['id'],
		'revision' => $design['revision'],
		'document' => $design['document'],
		'resolved' => encode_document( $resolved['config'] ),
	);
}

/** Create an independent draft from the currently published user layer. */
function ability_create_draft( array $input ) {
	$live = live_design();
	return save_style_draft( array(
		'name' => $input['name'],
		'document' => $live['document'],
		'baseRevision' => $live['revision'],
	) );
}

/**
 * Apply object-path changes without copying inherited values or mutating arrays.
 * To edit an ordered preset list, replace that list as a single JSON value.
 */
function apply_style_changes( $document, array $changes ) {
	$copy = parse_document( encode_document( $document ) );
	if ( is_wp_error( $copy ) ) {
		return $copy;
	}
	foreach ( $changes as $change ) {
		$path = $change['path'] ?? array();
		$operation = $change['operation'] ?? '';
		if ( count( $path ) < 2 || count( $path ) > 16 || ! in_array( $path[0], array( 'settings', 'styles' ), true ) || ! in_array( $operation, array( 'set', 'reset' ), true ) ) {
			return new WP_Error( 'wpigma_invalid_change', __( 'Use a settings or styles object path and a set or reset operation.', 'wpigma' ), array( 'status' => 400 ) );
		}
		foreach ( $path as $key ) {
			if ( ! is_string( $key ) || '' === $key || strlen( $key ) > 200 || in_array( $key, array( '__proto__', 'constructor', 'prototype' ), true ) ) {
				return new WP_Error( 'wpigma_invalid_path', __( 'Invalid style path.', 'wpigma' ), array( 'status' => 400 ) );
			}
		}
		$leaf = array_pop( $path );
		$node = $copy;
		foreach ( $path as $key ) {
			if ( ! property_exists( $node, $key ) ) {
				if ( 'reset' === $operation ) {
					continue 2;
				}
				$node->{$key} = new \stdClass();
			}
			if ( ! is_object( $node->{$key} ) ) {
				return new WP_Error( 'wpigma_invalid_path', __( 'Cannot traverse a scalar or array. Replace the complete value instead.', 'wpigma' ), array( 'status' => 400 ) );
			}
			$node = $node->{$key};
		}
		if ( 'reset' === $operation ) {
			unset( $node->{$leaf} );
			continue;
		}
		if ( ! isset( $change['valueJson'] ) || ! is_string( $change['valueJson'] ) ) {
			return new WP_Error( 'wpigma_invalid_value', __( 'Set requires a JSON-encoded value.', 'wpigma' ), array( 'status' => 400 ) );
		}
		try {
			$node->{$leaf} = json_decode( $change['valueJson'], false, 64, JSON_THROW_ON_ERROR );
		} catch ( \JsonException $error ) {
			return new WP_Error( 'wpigma_invalid_value', __( 'Invalid JSON value.', 'wpigma' ), array( 'status' => 400 ) );
		}
	}
	return parse_document( encode_document( $copy ) );
}

/** Update only a saved draft; publishing is intentionally not an ability yet. */
function ability_update_styles( array $input ) {
	$design = get_design( $input['draftId'] );
	if ( is_wp_error( $design ) ) {
		return $design;
	}
	if ( $design['revision'] !== $input['expectedRevision'] ) {
		return new WP_Error( 'wpigma_conflict', __( 'Reload the draft before applying changes.', 'wpigma' ), array( 'status' => 409 ) );
	}
	$document = parse_document( $design['document'] );
	if ( is_wp_error( $document ) ) {
		return $document;
	}
	$updated = apply_style_changes( $document, $input['changes'] );
	if ( is_wp_error( $updated ) ) {
		return $updated;
	}
	return save_style_draft( array(
		'id' => $design['id'],
		'name' => $design['name'],
		'document' => encode_document( $updated ),
		'baseRevision' => $design['baseRevision'],
		'revision' => $input['expectedRevision'],
	) );
}

/** Register discoverable, permission-checked abilities via core. */
function register_abilities(): void {
	$string = array( 'type' => 'string' );
	$id = array( 'type' => 'integer', 'minimum' => 1 );
	$revision = array( 'type' => 'string', 'pattern' => '^[a-f0-9]{64}$' );
	$draft_output = array( 'type' => 'object', 'properties' => array(
		'id' => $id, 'name' => $string, 'document' => $string,
		'baseRevision' => $revision, 'revision' => $revision, 'modified' => $string,
	), 'required' => array( 'id', 'name', 'document', 'baseRevision', 'revision' ) );
	$common = array(
		'category' => 'wpigma-design',
		'permission_callback' => __NAMESPACE__ . '\\design_ability_permissions',
		'meta' => array( 'show_in_rest' => true ),
	);
	wp_register_ability( 'wpigma/get-styles', array_merge( $common, array(
		'label' => __( 'Read styles', 'wpigma' ),
		'description' => __( 'Read persisted published styles or a saved draft and the native resolved configuration. Both documents are JSON strings. Never writes styles.', 'wpigma' ),
		'input_schema' => array( 'type' => 'object', 'properties' => array( 'draftId' => array( 'type' => 'integer', 'minimum' => 0 ) ), 'additionalProperties' => false ),
		'output_schema' => array( 'type' => 'object', 'properties' => array(
			'target' => array( 'type' => 'string', 'enum' => array( 'draft', 'published' ) ),
			'id' => array( 'type' => 'integer' ), 'revision' => $revision,
			'document' => $string, 'resolved' => $string,
		), 'required' => array( 'target', 'id', 'revision', 'document', 'resolved' ) ),
		'execute_callback' => __NAMESPACE__ . '\\ability_get_styles',
	) ) );
	wp_register_ability( 'wpigma/list-style-drafts', array_merge( $common, array(
		'label' => __( 'List style drafts', 'wpigma' ),
		'description' => __( 'Find saved style drafts for the active theme, with revision identifiers.', 'wpigma' ),
		'output_schema' => array( 'type' => 'array', 'items' => $draft_output ),
		'execute_callback' => static function () {
			$posts = get_posts( array( 'post_type' => DESIGN_TYPE, 'post_status' => 'draft', 'numberposts' => -1, 'orderby' => 'modified', 'meta_key' => '_wpigma_theme', 'meta_value' => get_stylesheet() ) );
			return array_map( static fn( $post ) => get_design( $post->ID ), $posts );
		},
	) ) );
	wp_register_ability( 'wpigma/create-style-draft', array_merge( $common, array(
		'label' => __( 'Create style draft', 'wpigma' ),
		'description' => __( 'Create a named draft snapshot of published user styles. Does not change the live website.', 'wpigma' ),
		'input_schema' => array( 'type' => 'object', 'properties' => array( 'name' => array( 'type' => 'string', 'minLength' => 1, 'maxLength' => 200 ) ), 'required' => array( 'name' ), 'additionalProperties' => false ),
		'output_schema' => $draft_output,
		'execute_callback' => __NAMESPACE__ . '\\ability_create_draft',
	) ) );
	wp_register_ability( 'wpigma/update-styles', array_merge( $common, array(
		'label' => __( 'Update draft styles', 'wpigma' ),
		'description' => __( 'Apply a batch of targeted set/reset changes to a saved draft. Reset removes an override; never writes published styles. Read the draft revision before editing. Replace preset arrays as a whole.', 'wpigma' ),
		'input_schema' => array(
			'type' => 'object',
			'properties' => array(
				'draftId' => $id,
				'expectedRevision' => $revision,
				'changes' => array( 'type' => 'array', 'minItems' => 1, 'maxItems' => 100, 'items' => array(
					'type' => 'object',
					'properties' => array(
						'operation' => array( 'type' => 'string', 'enum' => array( 'set', 'reset' ) ),
						'path' => array( 'type' => 'array', 'minItems' => 2, 'maxItems' => 16, 'items' => $string ),
						'valueJson' => array( 'type' => 'string', 'maxLength' => 1048576, 'description' => 'JSON-encoded value for set; omit for reset.' ),
					),
					'required' => array( 'operation', 'path' ),
					'additionalProperties' => false,
				) ),
			),
			'required' => array( 'draftId', 'expectedRevision', 'changes' ),
			'additionalProperties' => false,
		),
		'output_schema' => $draft_output,
		'execute_callback' => __NAMESPACE__ . '\\ability_update_styles',
	) ) );
}
