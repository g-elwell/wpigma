<?php
/**
 * Workspace persistence and native Global Styles integration.
 *
 * @package wpigma
 */

namespace WPigma;

use WP_Error;
use WP_Theme_JSON;
use WP_Theme_JSON_Resolver;

const DESIGN_TYPE = 'wpigma_design';

/** Register private, revision-enabled design documents. */
function register_designs(): void {
	register_post_type(
		DESIGN_TYPE,
		array(
			'label'           => __( 'Style drafts', 'wpigma' ),
			'public'          => false,
			'show_ui'         => false,
			'show_in_rest'    => false,
			'supports'        => array( 'title', 'editor', 'revisions' ),
			'capability_type' => 'post',
			'map_meta_cap'    => true,
		)
	);
}

/**
 * Encode JSON safely for post storage, preserving object and array shapes.
 *
 * @param mixed $value Value to encode.
 * @return string Encoded JSON.
 */
function encode_document( $value ): string {
	return (string) wp_json_encode( $value, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP );
}

/**
 * Validate a user-layer document, without silently discarding unknown properties.
 *
 * @param mixed $json Candidate JSON document.
 * @return object|WP_Error Validated document or an error.
 */
function parse_document( $json ) {
	if ( ! is_string( $json ) || strlen( $json ) > 1048576 ) {
		return new WP_Error( 'wpigma_document_size', __( 'Design must be JSON under 1 MB.', 'wpigma' ), array( 'status' => 400 ) );
	}
	try {
		$value = json_decode( $json, false, 64, JSON_THROW_ON_ERROR );
	} catch ( \JsonException $error ) {
		return new WP_Error( 'wpigma_invalid_json', __( 'Invalid design JSON.', 'wpigma' ), array( 'status' => 400 ) );
	}
	if ( ! is_object( $value ) || ! isset( $value->version ) || ! is_int( $value->version ) || WP_Theme_JSON::LATEST_SCHEMA !== $value->version || ! isset( $value->settings, $value->styles ) || ! is_object( $value->settings ) || ! is_object( $value->styles ) || array_diff( array_keys( get_object_vars( $value ) ), array( 'version', 'settings', 'styles' ) ) ) {
		return new WP_Error( 'wpigma_invalid_document', __( 'Use the current theme.json version with settings and styles objects only. Theme file metadata is not a Global Styles override.', 'wpigma' ), array( 'status' => 400 ) );
	}
	// Guard the stylesheet embedding boundary even for raw JSON imports.
	if ( preg_match( '~</?(?:style|script)(?:[\s>/]|$)~i', wp_json_encode( $value, JSON_UNESCAPED_SLASHES ) ) ) {
		return new WP_Error( 'wpigma_unsafe_document', __( 'HTML style or script tags are not permitted in design documents.', 'wpigma' ), array( 'status' => 400 ) );
	}
	return $value;
}

/** Get the actual persisted native user layer, not the merged theme. */
function live_design(): array {
	$id       = WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
	$post     = $id ? get_post( $id ) : null;
	$raw      = $post ? json_decode( $post->post_content ) : null;
	$document = (object) array(
		'version'  => WP_Theme_JSON::LATEST_SCHEMA,
		'settings' => (object) ( $raw->settings ?? array() ),
		'styles'   => (object) ( $raw->styles ?? array() ),
	);
	// Migrate older documents through WordPress before editing.
	if ( isset( $raw->version ) && WP_Theme_JSON::LATEST_SCHEMA !== $raw->version ) {
		$migrated           = ( new WP_Theme_JSON( json_decode( encode_document( $raw ), true ), 'custom' ) )->get_raw_data();
		$document->settings = (object) ( $migrated['settings'] ?? array() );
		$document->styles   = (object) ( $migrated['styles'] ?? array() );
	}
	$json = encode_document( $document );
	return array(
		'id'       => (int) $id,
		'document' => $json,
		'revision' => hash( 'sha256', get_stylesheet() . ':' . ( $post->post_content ?? '' ) ),
	);
}

/**
 * Retrieve a workspace, restricted to the active theme.
 *
 * @param int $id Draft identifier.
 * @return array|WP_Error Draft or an error.
 */
function get_design( int $id ) {
	$post = get_post( $id );
	if ( ! $post || DESIGN_TYPE !== $post->post_type || 'draft' !== $post->post_status || get_stylesheet() !== get_post_meta( $id, '_wpigma_theme', true ) ) {
		return new WP_Error( 'wpigma_not_found', __( 'Design not found for this theme.', 'wpigma' ), array( 'status' => 404 ) );
	}
	return array(
		'id'           => $id,
		'name'         => $post->post_title,
		'document'     => $post->post_content,
		'baseRevision' => get_post_meta( $id, '_wpigma_base', true ),
		'revision'     => hash( 'sha256', $post->post_title . ':' . $post->post_content . ':' . get_post_meta( $id, '_wpigma_base', true ) ),
		'modified'     => $post->post_modified_gmt,
	);
}

/**
 * Resolve an alternative user layer through the native rendering engine.
 *
 * @param object $document Validated user-layer document.
 * @return array Resolved configuration and stylesheet.
 */
function resolve_design( $document ): array {
	$base = WP_Theme_JSON_Resolver::get_merged_data( 'theme' );
	$raw  = native_preview_data( $document );
	$base->merge( new WP_Theme_JSON( $raw, 'custom' ) );
	return array(
		'config' => $base->get_raw_data(),
		'css'    => $base->get_stylesheet(),
	);
}

/**
 * Apply the same capability-dependent CSS sanitisation as native Global Styles.
 *
 * @param object $document Validated user-layer document.
 * @return array Native user-layer data.
 */
function native_preview_data( $document ): array {
	$raw = json_decode( encode_document( $document ), true );
	return current_user_can( 'unfiltered_html' ) ? $raw : WP_Theme_JSON::remove_insecure_properties( $raw, 'custom' );
}

/**
 * Persist a style draft using the same rules for REST and abilities.
 *
 * @param array $request Draft name, document and revision information.
 * @return array|WP_Error Saved draft or an error.
 */
function save_style_draft( array $request ) {
	$id  = (int) ( $request['id'] ?? 0 );
	$doc = parse_document( $request['document'] );
	if ( is_wp_error( $doc ) ) {
		return $doc;
	}
	$name = sanitize_text_field( (string) $request['name'] );
	if ( '' === $name || strlen( $name ) > 200 ) {
		return new WP_Error( 'wpigma_name', __( 'Enter a design name of up to 200 bytes.', 'wpigma' ), array( 'status' => 400 ) );
	}
	$base = (string) $request['baseRevision'];
	if ( $id ) {
		$existing = get_design( $id );
		if ( is_wp_error( $existing ) ) {
			return $existing;
		}
		if ( $existing['revision'] !== $request['revision'] ) {
			return new WP_Error( 'wpigma_conflict', __( 'This draft has changed. Reload it before saving.', 'wpigma' ), array( 'status' => 409 ) );
		}
		$base = $existing['baseRevision'];
	} elseif ( ! preg_match( '/^[a-f0-9]{64}$/D', $base ) ) {
		return new WP_Error( 'wpigma_base', __( 'A valid base revision is required.', 'wpigma' ), array( 'status' => 400 ) );
	}
	$post_id = wp_insert_post(
		wp_slash(
			array(
				'ID'           => $id,
				'post_type'    => DESIGN_TYPE,
				'post_status'  => 'draft',
				'post_title'   => $name,
				'post_content' => encode_document( $doc ),
				'meta_input'   => array(
					'_wpigma_theme' => get_stylesheet(),
					'_wpigma_base'  => $base,
				),
			)
		),
		true
	);
	return is_wp_error( $post_id ) ? $post_id : get_design( $post_id );
}


/** List drafts for the active theme. */
function list_style_drafts(): array {
	$posts  = get_posts(
		array(
			'post_type'   => DESIGN_TYPE,
			'post_status' => 'draft',
			'numberposts' => -1,
			'orderby'     => 'modified',
			// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Drafts are stored as private posts and must be filtered by theme.
			'meta_key'    => '_wpigma_theme',
			// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value -- Match only the active theme's drafts.
			'meta_value'  => get_stylesheet(),
		)
	);
	$drafts = array();
	foreach ( $posts as $post ) {
		$draft = get_design( $post->ID );
		if ( ! is_wp_error( $draft ) ) {
			$drafts[] = $draft;
		}
	}
	return $drafts;
}

/** Shared installed-runtime theme context for the editor and agents. */
function theme_context(): array {
	$base = WP_Theme_JSON_Resolver::get_merged_data( 'theme' );
	return array(
		'theme'           => get_stylesheet(),
		'themeName'       => wp_get_theme()->get( 'Name' ),
		'home'            => home_url( '/' ),
		'version'         => WP_Theme_JSON::LATEST_SCHEMA,
		'canUseCustomCSS' => current_user_can( 'unfiltered_html' ),
		'live'            => live_design(),
		'base'            => $base->get_raw_data(),
		'blocks'          => array_keys( \WP_Block_Type_Registry::get_instance()->get_all_registered() ),
		'schema'          => array(
			'styles'        => WP_Theme_JSON::VALID_STYLES,
			'settings'      => WP_Theme_JSON::VALID_SETTINGS,
			'elements'      => array_keys( WP_Theme_JSON::ELEMENTS ),
			'elementStates' => WP_Theme_JSON::VALID_ELEMENT_PSEUDO_SELECTORS,
			'blockStates'   => defined( 'WP_Theme_JSON::VALID_BLOCK_PSEUDO_SELECTORS' ) ? WP_Theme_JSON::VALID_BLOCK_PSEUDO_SELECTORS : array(),
			'breakpoints'   => method_exists( WP_Theme_JSON::class, 'get_viewport_media_queries' ) ? array_keys( WP_Theme_JSON::get_viewport_media_queries( $base->get_settings()['viewport'] ?? null ) ) : array(),
		),
	);
}


/**
 * Read a path without conflating an absent declaration with null or false.
 *
 * @param mixed $document Document or subtree to inspect.
 * @param array $path     Ordered property keys.
 * @return array Declaration presence and JSON value.
 */
function declared_value( $document, array $path ): array {
	foreach ( $path as $key ) {
		if ( is_object( $document ) && property_exists( $document, $key ) ) {
			$document = $document->{$key};
		} elseif ( is_array( $document ) && array_key_exists( $key, $document ) ) {
			$document = $document[ $key ];
		} else {
			return array(
				'present'   => false,
				'valueJson' => 'null',
			);
		}
	}
	return array(
		'present'   => true,
		'valueJson' => encode_document( $document ),
	);
}

/**
 * Read native layer declarations, not browser CSS cascade or inferred inheritance.
 *
 * @param array $path Ordered property keys under styles or settings.
 * @param int   $id   Draft identifier, or zero for published styles.
 * @return array|WP_Error Layer declarations or an error.
 */
function style_provenance( array $path, int $id = 0 ) {
	if ( count( $path ) < 2 || count( $path ) > 16 || ! in_array( $path[0], array( 'styles', 'settings' ), true ) ) {
		return new WP_Error( 'wpigma_invalid_path', __( 'Use a path under settings or styles.', 'wpigma' ), array( 'status' => 400 ) );
	}
	foreach ( $path as $key ) {
		if ( ! is_string( $key ) || '' === $key || strlen( $key ) > 200 ) {
			return new WP_Error( 'wpigma_invalid_path', __( 'Invalid style path.', 'wpigma' ), array( 'status' => 400 ) );
		}
	}
	$live   = live_design();
	$target = $id ? get_design( $id ) : $live;
	if ( is_wp_error( $target ) ) {
		return $target;
	}
	$document = parse_document( $target['document'] );
	if ( is_wp_error( $document ) ) {
		return $document;
	}
	$layers       = array(
		'default'                   => WP_Theme_JSON_Resolver::get_core_data()->get_raw_data(),
		'blocks'                    => WP_Theme_JSON_Resolver::get_block_data()->get_raw_data(),
		'theme'                     => WP_Theme_JSON_Resolver::get_theme_data()->get_raw_data(),
		$id ? 'draft' : 'published' => $document,
	);
	$declarations = array();
	foreach ( $layers as $origin => $layer ) {
		$declarations[] = array_merge( array( 'origin' => $origin ), declared_value( $layer, $path ) );
	}
	$resolved = $id ? resolve_design( $document )['config'] : WP_Theme_JSON_Resolver::get_merged_data()->get_raw_data();
	return array(
		'target'    => $id ? 'draft' : 'published',
		'path'      => $path,
		'revision'  => $target['revision'],
		'layers'    => $declarations,
		'published' => declared_value( json_decode( $live['document'] ), $path ),
		'resolved'  => declared_value( $resolved, $path ),
	);
}
