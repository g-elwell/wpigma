<?php
/**
 * WordPress-native server abilities for style discovery and draft authoring.
 *
 * @package wpigma
 */

namespace WPigma;

use WP_Error;

/** Register the design ability category. */
function register_ability_category(): void {
	wp_register_ability_category(
		'wpigma-design',
		array(
			'label'       => __( 'WordPress design', 'wpigma' ),
			'description' => __( 'Inspect native styles, safely edit unpublished style drafts and manage personal design canvases.', 'wpigma' ),
		)
	);
}

/** Match the existing REST controller's access policy. */
function design_ability_permissions(): bool {
	return current_user_can( 'edit_theme_options' ) && wp_is_block_theme();
}

/**
 * Read the actual user layer and independently resolved configuration.
 *
 * @param array|null $input Optional draft selector.
 * @return array|WP_Error Style data or an error.
 */
function ability_get_styles( ?array $input = null ) {
	$id     = $input['draftId'] ?? 0;
	$design = $id ? get_design( $id ) : live_design();
	if ( is_wp_error( $design ) ) {
		return $design;
	}
	$document = parse_document( $design['document'] );
	if ( is_wp_error( $document ) ) {
		return $document;
	}
	$resolved = $id ? resolve_design( $document )['config'] : \WP_Theme_JSON_Resolver::get_merged_data()->get_raw_data();
	return array(
		'target'   => $id ? 'draft' : 'published',
		'id'       => (int) $design['id'],
		'revision' => $design['revision'],
		'document' => $design['document'],
		'resolved' => encode_document( $resolved ),
	);
}

/**
 * Create an independent draft from the currently published user layer.
 *
 * @param array $input Draft creation arguments, including the name.
 * @return array|WP_Error Saved draft or an error.
 */
function ability_create_draft( array $input ) {
	$live = live_design();
	return save_style_draft(
		array(
			'name'         => $input['name'],
			'document'     => $live['document'],
			'baseRevision' => $live['revision'],
		)
	);
}

/**
 * Apply object-path changes without copying inherited values or mutating arrays.
 * To edit an ordered preset list, replace that list as a single JSON value.
 *
 * @param object $document User-layer document to copy.
 * @param array  $changes  Ordered set or reset operations.
 * @return object|WP_Error Updated document or an error.
 */
function apply_style_changes( $document, array $changes ) {
	$copy = parse_document( encode_document( $document ) );
	if ( is_wp_error( $copy ) ) {
		return $copy;
	}
	foreach ( $changes as $change ) {
		$path      = $change['path'] ?? array();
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

/**
 * Update only a saved draft; publishing is intentionally not an ability yet.
 *
 * @param array $input Draft identifier, expected revision and changes.
 * @return array|WP_Error Updated draft or an error.
 */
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
	return save_style_draft(
		array(
			'id'           => $design['id'],
			'name'         => $design['name'],
			'document'     => encode_document( $updated ),
			'baseRevision' => $design['baseRevision'],
			'revision'     => $input['expectedRevision'],
		)
	);
}

/** Register discoverable, permission-checked abilities via core. */
function register_abilities(): void {
	register_canvas_abilities();
	$string       = array( 'type' => 'string' );
	$id           = array(
		'type'    => 'integer',
		'minimum' => 1,
	);
	$revision     = array(
		'type'    => 'string',
		'pattern' => '^[a-f0-9]{64}$',
	);
	$draft_output = array(
		'type'       => 'object',
		'properties' => array(
			'id'           => $id,
			'name'         => $string,
			'document'     => $string,
			'baseRevision' => $revision,
			'revision'     => $revision,
			'modified'     => $string,
		),
		'required'   => array( 'id', 'name', 'document', 'baseRevision', 'revision' ),
	);
	$common       = array(
		'category'            => 'wpigma-design',
		'permission_callback' => __NAMESPACE__ . '\\design_ability_permissions',
		'meta'                => array( 'show_in_rest' => true ),
	);
	wp_register_ability(
		'wpigma/get-theme-context',
		array_merge(
			$common,
			array(
				'label'            => __( 'Discover theme capabilities', 'wpigma' ),
				'description'      => __( 'Discover active theme, native schema, registered blocks, inherited defaults and published styles. The context is a JSON string from the same service as the WPigma editor.', 'wpigma' ),
				'output_schema'    => $string,
				'execute_callback' => static fn() => encode_document( theme_context() ),
			)
		)
	);
	wp_register_ability(
		'wpigma/get-style-provenance',
		array_merge(
			$common,
			array(
				'label'            => __( 'Inspect style declarations', 'wpigma' ),
				'description'      => __( 'Inspect a settings or styles path in native default, block, theme and selected user layers. Returns separate declarations, published comparison and native resolved value, not browser CSS cascade. Each value is JSON encoded; present distinguishes absent from null.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array(
						'draftId' => array(
							'type'    => 'integer',
							'minimum' => 0,
						),
						'path'    => array(
							'type'     => 'array',
							'minItems' => 2,
							'maxItems' => 16,
							'items'    => $string,
						),
					),
					'required'             => array( 'path' ),
					'additionalProperties' => false,
				),
				'output_schema'    => array(
					'type'       => 'object',
					'properties' => array(
						'target'    => $string,
						'path'      => array(
							'type'  => 'array',
							'items' => $string,
						),
						'revision'  => $revision,
						'layers'    => array(
							'type'  => 'array',
							'items' => array(
								'type'       => 'object',
								'properties' => array(
									'origin'    => $string,
									'present'   => array( 'type' => 'boolean' ),
									'valueJson' => $string,
								),
								'required'   => array( 'origin', 'present', 'valueJson' ),
							),
						),
						'published' => array(
							'type'       => 'object',
							'properties' => array(
								'present'   => array( 'type' => 'boolean' ),
								'valueJson' => $string,
							),
							'required'   => array( 'present', 'valueJson' ),
						),
						'resolved'  => array(
							'type'       => 'object',
							'properties' => array(
								'present'   => array( 'type' => 'boolean' ),
								'valueJson' => $string,
							),
							'required'   => array( 'present', 'valueJson' ),
						),
					),
					'required'   => array( 'target', 'path', 'revision', 'layers', 'published', 'resolved' ),
				),
				'execute_callback' => static fn( $input ) => style_provenance( $input['path'], $input['draftId'] ?? 0 ),
			)
		)
	);
	wp_register_ability(
		'wpigma/get-preview-url',
		array_merge(
			$common,
			array(
				'label'            => __( 'Get site preview link', 'wpigma' ),
				'description'      => __( 'Return a link that the current authenticated browser user can open to start previewing a saved draft. Does not start a preview or change published styles. Requires a browser login session.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array( 'draftId' => $id ),
					'required'             => array( 'draftId' ),
					'additionalProperties' => false,
				),
				'output_schema'    => array(
					'type'   => 'string',
					'format' => 'uri',
				),
				'execute_callback' => static function ( $input ) {
					$draft = get_design( $input['draftId'] );
					if ( is_wp_error( $draft ) ) {
						return $draft;
					}
					if ( ! site_preview_available() || ! wp_get_session_token() ) {
						return new WP_Error( 'wpigma_preview_unavailable', __( 'Site preview requires a supported cache configuration and browser login.', 'wpigma' ), array( 'status' => 403 ) );
					}
					return site_preview_action_url( 'start', $draft['id'] );
				},
			)
		)
	);
	wp_register_ability(
		'wpigma/get-styles',
		array_merge(
			$common,
			array(
				'label'            => __( 'Read styles', 'wpigma' ),
				'description'      => __( 'Read persisted published styles or a saved draft and the native resolved configuration. Both documents are JSON strings. Never writes styles.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array(
						'draftId' => array(
							'type'    => 'integer',
							'minimum' => 0,
						),
					),
					'additionalProperties' => false,
				),
				'output_schema'    => array(
					'type'       => 'object',
					'properties' => array(
						'target'   => array(
							'type' => 'string',
							'enum' => array( 'draft', 'published' ),
						),
						'id'       => array( 'type' => 'integer' ),
						'revision' => $revision,
						'document' => $string,
						'resolved' => $string,
					),
					'required'   => array( 'target', 'id', 'revision', 'document', 'resolved' ),
				),
				'execute_callback' => __NAMESPACE__ . '\\ability_get_styles',
			)
		)
	);
	wp_register_ability(
		'wpigma/list-style-drafts',
		array_merge(
			$common,
			array(
				'label'            => __( 'List style drafts', 'wpigma' ),
				'description'      => __( 'Find saved style drafts for the active theme, with revision identifiers.', 'wpigma' ),
				'output_schema'    => array(
					'type'  => 'array',
					'items' => $draft_output,
				),
				'execute_callback' => __NAMESPACE__ . '\\list_style_drafts',
			)
		)
	);
	wp_register_ability(
		'wpigma/create-style-draft',
		array_merge(
			$common,
			array(
				'label'            => __( 'Create style draft', 'wpigma' ),
				'description'      => __( 'Create a named draft snapshot of published user styles. Does not change the live website.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array(
						'name' => array(
							'type'      => 'string',
							'minLength' => 1,
							'maxLength' => 200,
						),
					),
					'required'             => array( 'name' ),
					'additionalProperties' => false,
				),
				'output_schema'    => $draft_output,
				'execute_callback' => __NAMESPACE__ . '\\ability_create_draft',
			)
		)
	);
	wp_register_ability(
		'wpigma/update-styles',
		array_merge(
			$common,
			array(
				'label'            => __( 'Update draft styles', 'wpigma' ),
				'description'      => __( 'Apply a batch of targeted set/reset changes to a saved draft. Reset removes an override; never writes published styles. Read the draft revision before editing. Replace preset arrays as a whole.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array(
						'draftId'          => $id,
						'expectedRevision' => $revision,
						'changes'          => array(
							'type'     => 'array',
							'minItems' => 1,
							'maxItems' => 100,
							'items'    => array(
								'type'                 => 'object',
								'properties'           => array(
									'operation' => array(
										'type' => 'string',
										'enum' => array( 'set', 'reset' ),
									),
									'path'      => array(
										'type'     => 'array',
										'minItems' => 2,
										'maxItems' => 16,
										'items'    => $string,
									),
									'valueJson' => array(
										'type'        => 'string',
										'maxLength'   => 1048576,
										'description' => 'JSON-encoded value for set; omit for reset.',
									),
								),
								'required'             => array( 'operation', 'path' ),
								'additionalProperties' => false,
							),
						),
					),
					'required'             => array( 'draftId', 'expectedRevision', 'changes' ),
					'additionalProperties' => false,
				),
				'output_schema'    => $draft_output,
				'execute_callback' => __NAMESPACE__ . '\\ability_update_styles',
			)
		)
	);
}

/**
 * Apply a revision-checked batch to the current user's saved draft canvas.
 *
 * @param array $input Draft ID, revision and frame changes.
 * @return array|WP_Error Saved canvas snapshot or error.
 */
function ability_update_canvas( array $input ) {
	$id       = $input['draftId'];
	$snapshot = get_canvas_snapshot( $id );
	if ( is_wp_error( $snapshot ) ) {
		return $snapshot;
	}
	if ( $snapshot['revision'] !== $input['expectedRevision'] ) {
		return new WP_Error( 'wpigma_canvas_conflict', __( 'Reload the canvas before editing.', 'wpigma' ), array( 'status' => 409 ) );
	}
	$updated = apply_canvas_changes( $snapshot['canvas'], $input['changes'] );
	if ( is_wp_error( $updated ) ) {
		return $updated;
	}
	$original = array_column( $snapshot['canvas']['frames'], null, 'id' );
	foreach ( $updated['frames'] as $frame ) {
		$previous = $original[ $frame['id'] ] ?? array();
		if ( ( $previous['markup'] ?? '' ) !== $frame['markup'] ) {
			// AI-authored markup must pass native post-content sanitisation, even for administrators.
			// Reject rather than silently rewriting a composition.
			if ( strlen( $frame['markup'] ) > 262144 || filter_block_content( wp_kses_post( $frame['markup'] ), 'post' ) !== $frame['markup'] ) {
				return new WP_Error( 'wpigma_composition_invalid', __( 'Composition markup exceeds 256 KB or contains content rejected by WordPress sanitisation.', 'wpigma' ), array( 'status' => 400 ) );
			}
		}
		if ( 'url' === $frame['source'] && ( ( $previous['source'] ?? '' ) !== $frame['source'] || ( $previous['url'] ?? '' ) !== $frame['url'] || ( $previous['renderer'] ?? '' ) !== $frame['renderer'] ) ) {
			$url = preview_url( $frame['url'] );
			if ( is_wp_error( $url ) || 'frontend' !== $frame['renderer'] ) {
				return new WP_Error( 'wpigma_canvas_url', __( 'URL frames require a public same-site URL and frontend renderer.', 'wpigma' ), array( 'status' => 400 ) );
			}
		}
	}
	return save_canvas( $id, $updated, $input['expectedRevision'] );
}

/** Register canvas abilities using the same persistent frame representation as the editor. */
function register_canvas_abilities(): void {
	$string = array( 'type' => 'string' );
	$id     = array(
		'type'    => 'integer',
		'minimum' => 1,
	);
	$revision = array(
		'type'    => 'string',
		'pattern' => '^[a-f0-9]{64}$',
	);
	$frame_id = array(
		'type'    => 'string',
		'pattern' => '^[a-zA-Z0-9_-]{1,64}$',
	);
	$fields = array(
		'name'       => array(
			'type'      => 'string',
			'maxLength' => 100,
		),
		'source'     => array(
			'type' => 'string',
			'enum' => array( 'style-book', 'block', 'composition', 'pattern', 'template', 'part', 'post', 'url' ),
		),
		'renderer'   => array(
			'type' => 'string',
			'enum' => array( 'editor', 'frontend' ),
		),
		'heightMode' => array(
			'type' => 'string',
			'enum' => array( 'auto', 'fixed' ),
		),
		'width'      => array(
			'type'    => 'integer',
			'minimum' => 240,
			'maximum' => 1920,
		),
		'height'     => array(
			'type'    => 'integer',
			'minimum' => 120,
			'maximum' => 2400,
		),
		'x'          => array(
			'type'    => 'integer',
			'minimum' => 0,
			'maximum' => 30000,
		),
		'y'          => array(
			'type'    => 'integer',
			'minimum' => 0,
			'maximum' => 30000,
		),
		'block'      => $string,
		'record'     => array(
			'type'        => 'string',
			'description' => 'Native source record or registered pattern identifier, as used in the editor.',
		),
		'post'       => array(
			'type'        => 'string',
			'description' => 'Native post ID, or template query context.',
		),
		'url'        => $string,
		'markup'     => array(
			'type'        => 'string',
			'maxLength'   => 262144,
			'description' => 'Native serialized WordPress block markup for a private composition.',
		),
	);
	$view = array(
		'mode'   => array(
			'type' => 'string',
			'enum' => array( 'focus', 'canvas' ),
		),
		'zoom'   => array(
			'type'    => 'integer',
			'minimum' => 10,
			'maximum' => 100,
		),
		'active' => $string,
	);
	$output = array(
		'type'       => 'object',
		'properties' => array(
			'revision' => $revision,
			'stored'   => array( 'type' => 'boolean' ),
			'canvas'   => array(
				'type'       => 'object',
				'properties' => array_merge(
					$view,
					array(
						'version' => array(
							'type' => 'integer',
							'enum' => array( 1 ),
						),
						'frames'  => array(
							'type'  => 'array',
							'items' => array(
								'type'       => 'object',
								'properties' => array_merge( array( 'id' => $frame_id ), $fields ),
							),
						),
					)
				),
			),
		),
		'required'   => array( 'canvas', 'revision', 'stored' ),
	);
	$common = array(
		'category'            => 'wpigma-design',
		'permission_callback' => __NAMESPACE__ . '\\design_ability_permissions',
		'output_schema'       => $output,
		'meta'                => array( 'show_in_rest' => true ),
	);
	wp_register_ability(
		'wpigma/get-canvas',
		array_merge(
			$common,
			array(
				'label'            => __( 'Read design canvas', 'wpigma' ),
				'description'      => __( 'Read your personal canvas for a saved style draft, including frame IDs, source references, native composition markup, viewport sizes and revision. Does not read unsaved browser state.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array( 'draftId' => $id ),
					'required'             => array( 'draftId' ),
					'additionalProperties' => false,
				),
				'meta'             => array(
					'show_in_rest' => true,
					'annotations'  => array( 'readonly' => true ),
				),
				'execute_callback' => static fn( $input ) => get_canvas_snapshot( $input['draftId'] ),
			)
		)
	);
	wp_register_ability(
		'wpigma/update-canvas',
		array_merge(
			$common,
			array(
				'label'            => __( 'Update design canvas', 'wpigma' ),
				'description'      => __( 'Read the canvas revision first. Apply an ordered batch of add-frame, update-frame, remove-frame or set-view operations. Frame IDs are stable; update only the provided properties. To create or edit a private composition, use source composition and native WordPress block markup. All frames share the selected saved draft styles. Never writes posts, patterns, templates or published styles.', 'wpigma' ),
				'input_schema'     => array(
					'type'                 => 'object',
					'properties'           => array(
						'draftId'          => $id,
						'expectedRevision' => $revision,
						'changes'          => array(
							'type'     => 'array',
							'minItems' => 1,
							'maxItems' => 32,
							'items'    => array(
								'type'                 => 'object',
								'properties'           => array(
									'operation' => array(
										'type' => 'string',
										'enum' => array( 'add-frame', 'update-frame', 'remove-frame', 'set-view' ),
									),
									'frameId'   => $frame_id,
									'frame'     => array(
										'type'                 => 'object',
										'properties'           => $fields,
										'additionalProperties' => false,
									),
									'view'      => array(
										'type'                 => 'object',
										'properties'           => $view,
										'additionalProperties' => false,
									),
								),
								'required'             => array( 'operation' ),
								'additionalProperties' => false,
							),
						),
					),
					'required'             => array( 'draftId', 'expectedRevision', 'changes' ),
					'additionalProperties' => false,
				),
				'execute_callback' => __NAMESPACE__ . '\\ability_update_canvas',
			)
		)
	);
}
