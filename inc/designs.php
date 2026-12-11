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
const NATIVE_DESIGN_TYPE = 'wp_global_styles';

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

/**
 * List native Global Styles records for the active theme, using core's taxonomy.
 *
 * @param string $status Post status.
 * @return array Native posts.
 */
function native_design_posts( string $status ): array {
	return get_posts(
		array(
			'post_type'      => NATIVE_DESIGN_TYPE,
			'post_status'    => $status,
			'numberposts'    => -1,
			'orderby'        => 'date',
			'order'          => 'DESC',
			// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query -- Use the same theme ownership as the core resolver.
			'tax_query'      => array(
				array(
					'taxonomy' => 'wp_theme',
					'field'    => 'name',
					'terms'    => get_stylesheet(),
				),
			),
		)
	);
}

/**
 * Read a native style record without exposing its storage marker.
 *
 * @param \WP_Post|null $post Native post.
 * @param string        $status Document lifecycle status.
 * @return array Design record.
 */
function native_design_record( $post, string $status ): array {
	$raw      = $post ? json_decode( $post->post_content ) : null;
	$document = (object) array(
		'version'  => WP_Theme_JSON::LATEST_SCHEMA,
		'settings' => (object) ( $raw->settings ?? array() ),
		'styles'   => (object) ( $raw->styles ?? array() ),
	);
	if ( isset( $raw->version ) && WP_Theme_JSON::LATEST_SCHEMA !== $raw->version ) {
		$migrated           = ( new WP_Theme_JSON( json_decode( encode_document( $raw ), true ), 'custom' ) )->get_raw_data();
		$document->settings = (object) ( $migrated['settings'] ?? array() );
		$document->styles   = (object) ( $migrated['styles'] ?? array() );
	}
	$id       = (int) ( $post->ID ?? 0 );
	$base = 'draft' === $status ? get_post_meta( $id, '_wpigma_base', true ) : '';
	$revision = hash( 'sha256', encode_document( array( get_stylesheet(), $id, $status, $post->post_title ?? '', $post->post_content ?? '', $base ) ) );
	return array(
		'id'           => $id,
		'name'         => $post->post_title ?? __( 'Live design', 'wpigma' ),
		'status'       => $status,
		'document'     => encode_document( $document ),
		'revision'     => $revision,
		'baseRevision' => 'live' === $status ? $revision : $base,
		'modified'     => $post->post_modified_gmt ?? '',
	);
}

/** Get the actual persisted native user layer, not the merged theme. */
function live_design(): array {
	$id = WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
	return native_design_record( $id ? get_post( $id ) : null, 'live' );
}

/**
 * Retrieve a draft restricted to the active theme; never permit implicit live writes.
 *
 * @param int $id Draft identifier.
 * @return array|WP_Error Draft or an error.
 */
function get_design( int $id ) {
	$post = get_post( $id );
	if ( $post && 'draft' === $post->post_status && NATIVE_DESIGN_TYPE === $post->post_type ) {
		$themes = wp_get_object_terms( $id, 'wp_theme', array( 'fields' => 'names' ) );
		if ( ! is_wp_error( $themes ) && in_array( get_stylesheet(), $themes, true ) ) {
			return native_design_record( $post, 'draft' );
		}
	}
	// Legacy drafts remain readable until an explicit save or publication migrates them.
	if ( ! $post || DESIGN_TYPE !== $post->post_type || 'draft' !== $post->post_status || get_stylesheet() !== get_post_meta( $id, '_wpigma_theme', true ) ) {
		return new WP_Error( 'wpigma_not_found', __( 'Draft not found for this theme.', 'wpigma' ), array( 'status' => 404 ) );
	}
	return array(
		'id'           => $id,
		'name'         => $post->post_title,
		'status'       => 'draft',
		'document'     => $post->post_content,
		'baseRevision' => get_post_meta( $id, '_wpigma_base', true ),
		'revision'     => hash( 'sha256', $post->post_title . ':' . $post->post_content . ':' . get_post_meta( $id, '_wpigma_base', true ) ),
		'modified'     => $post->post_modified_gmt,
	);
}

/**
 * Retrieve either editing target, including the live design for canvas access.
 *
 * @param int $id Design identifier.
 * @return array|WP_Error Design or error.
 */
function get_design_record( int $id ) {
	$live = live_design();
	return $id && $id === $live['id'] ? $live : get_design( $id );
}

/**
 * Serialize WPigma lifecycle mutations using a per-theme database-backed mutex.
 * An abandoned lock deliberately fails closed rather than risking a concurrent publication.
 *
 * @param callable $operation Operation executed while holding the lock.
 * @return mixed Operation result or error.
 */
function with_design_lock( callable $operation ) {
	global $wpdb;
	$key = '_wpigma_design_lock_' . hash( 'sha256', get_stylesheet() );
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Atomic unique-key lock; the options API is not a compare-and-set mutex.
	$locked = $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, %s, 'no')", $key, 'locked' ) );
	if ( 1 !== $locked ) {
		return new WP_Error( 'wpigma_design_locked', __( 'Another design operation is in progress. Retry after it completes.', 'wpigma' ), array( 'status' => 409 ) );
	}
	try {
		wp_clean_theme_json_cache();
		return $operation();
	} finally {
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Release only the mutex acquired above.
		$wpdb->delete( $wpdb->options, array( 'option_name' => $key ), array( '%s' ) );
	}
}

/**
 * Track the precise in-process native REST request authorised by WPigma.
 *
 * @param \WP_REST_Request|null $request Request or null.
 * @param bool                  $set     Set or read the current request.
 * @return \WP_REST_Request|null Active internal request.
 */
function native_style_write_request( $request = null, bool $set = false ) {
	static $active = null;
	if ( $set ) {
		$active = $request;
	}
	return $active;
}

/**
 * Protect alternative native designs from normal Site Editor and REST writes.
 *
 * @param mixed            $response Existing response.
 * @param array            $handler  REST handler.
 * @param \WP_REST_Request $request  REST request.
 * @return mixed Response or error.
 */
function guard_native_draft_rest( $response, $handler, $request ) {
	if ( is_wp_error( $response ) || native_style_write_request() === $request || ! preg_match( '~^/wp/v2/global-styles/([0-9]+)(?:/|$)~', $request->get_route(), $matches ) ) {
		return $response;
	}
	$post = get_post( (int) $matches[1] );
	if ( ! $post || NATIVE_DESIGN_TYPE !== $post->post_type || 'draft' !== $post->post_status ) {
		return $response;
	}
	if ( ! in_array( $request->get_method(), array( 'GET', 'HEAD', 'OPTIONS' ), true ) ) {
		return new WP_Error( 'wpigma_native_draft_write', __( 'This design is not live. Reload the Site Editor or edit it in Pigment.', 'wpigma' ), array( 'status' => 409 ) );
	}
	if ( ! current_user_can( 'edit_theme_options' ) ) {
		return new WP_Error( 'wpigma_native_draft_read', __( 'You cannot access unpublished styles.', 'wpigma' ), array( 'status' => 403 ) );
	}
	return $response;
}

/**
 * Write native Global Styles through its REST controller for live changes and publication.
 *
 * @param int    $id Native post ID.
 * @param object $doc Validated style document.
 * @param string $name Design name.
 * @return true|WP_Error Success or error.
 */
function write_native_styles( int $id, $doc, string $name ) {
	$request = new \WP_REST_Request( 'POST', '/wp/v2/global-styles/' . $id );
	$request->set_header( 'Content-Type', 'application/json' );
	$request->set_body(
		encode_document(
			(object) array(
				'title'    => $name,
				'styles'   => $doc->styles,
				'settings' => $doc->settings,
			)
		)
	);
	native_style_write_request( $request, true );
	try {
		$result = rest_do_request( $request );
	} finally {
		native_style_write_request( null, true );
	}
	if ( $result->is_error() ) {
		return $result->as_error();
	}
	wp_clean_theme_json_cache();
	return true;
}

/**
 * Save explicitly to the current live record. Never fall back to a different target.
 *
 * @param array $request Live edit request with expected revision.
 * @return array|WP_Error Updated live record.
 */
function save_live_design( array $request ) {
	return with_design_lock(
		static function () use ( $request ) {
			$live = live_design();
			if ( ! $live['id'] || $live['id'] !== (int) ( $request['id'] ?? 0 ) || $live['revision'] !== ( $request['revision'] ?? null ) ) {
				return new WP_Error( 'wpigma_conflict', __( 'The live design changed. Reload before saving.', 'wpigma' ), array( 'status' => 409 ) );
			}
			$doc = parse_document( $request['document'] ?? null );
			if ( is_wp_error( $doc ) ) {
				return $doc;
			}
			$name = sanitize_text_field( (string) ( $request['name'] ?? '' ) );
			if ( '' === $name || strlen( $name ) > 200 ) {
				return new WP_Error( 'wpigma_name', __( 'Enter a design name of up to 200 bytes.', 'wpigma' ), array( 'status' => 400 ) );
			}
			$result = write_native_styles( $live['id'], $doc, $name );
			return is_wp_error( $result ) ? $result : live_design();
		}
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
	return with_design_lock( static function () use ( $request ) { return save_style_draft_unlocked( $request ); } );
}

/**
 * Persist a draft while holding the design lifecycle mutex.
 *
 * @param array $request Draft write request.
 * @return array|WP_Error Saved draft.
 */
function save_style_draft_unlocked( array $request ) {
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
	// Convert legacy drafts in place to preserve their design and canvas IDs.
	if ( $id && DESIGN_TYPE === get_post_type( $id ) ) {
		$terms = wp_set_object_terms( $id, get_stylesheet(), 'wp_theme' );
		if ( is_wp_error( $terms ) ) {
			return $terms;
		}
	}
	$doc->isGlobalStylesUserThemeJSON = true;
	$post_id = wp_insert_post(
		wp_slash(
			array(
				'ID'           => $id,
				'post_type'    => NATIVE_DESIGN_TYPE,
				'tax_input'    => array( 'wp_theme' => array( get_stylesheet() ) ),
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
	if ( is_wp_error( $post_id ) ) {
		return $post_id;
	}
	$saved = get_design( $post_id );
	if ( is_wp_error( $saved ) && ! $id ) {
		wp_delete_post( $post_id, true );
	}
	return $saved;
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
	foreach ( array_merge( native_design_posts( 'draft' ), $posts ) as $post ) {
		$draft = get_design( $post->ID );
		if ( ! is_wp_error( $draft ) ) {
			$drafts[] = $draft;
		}
	}
	usort( $drafts, static function ( $a, $b ) { return strcmp( $b['modified'], $a['modified'] ); } );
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
