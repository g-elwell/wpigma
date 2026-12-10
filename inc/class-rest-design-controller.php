<?php
/**
 * Authenticated design workspace REST endpoints.
 *
 * @package wpigma
 */
namespace WPigma;

use WP_Error;
use WP_REST_Controller;
use WP_REST_Request;
use WP_REST_Server;
use WP_Theme_JSON;
use WP_Theme_JSON_Resolver;

class REST_Design_Controller extends WP_REST_Controller {
	public function __construct() {
		$this->namespace = 'wpigma/v1';
	}

	public function permissions( $request ): bool {
		return current_user_can( 'edit_theme_options' ) && wp_is_block_theme();
	}

	public function register_routes(): void {
		$routes = array(
			array( '/canvas/(?P<id>\d+)', WP_REST_Server::READABLE, 'read_canvas' ),
			array( '/canvas/(?P<id>\d+)', WP_REST_Server::CREATABLE, 'save_canvas' ),
			array( '/bootstrap', WP_REST_Server::READABLE, 'bootstrap' ),
			array( '/designs', WP_REST_Server::READABLE, 'list_designs' ),
			array( '/designs', WP_REST_Server::CREATABLE, 'save_design' ),
			array( '/designs/(?P<id>\d+)', WP_REST_Server::EDITABLE, 'save_design' ),
			array( '/designs/(?P<id>\d+)', WP_REST_Server::DELETABLE, 'delete_design' ),
			array( '/designs/(?P<id>\d+)/publish', WP_REST_Server::CREATABLE, 'publish_design' ),
			array( '/designs/(?P<id>\d+)/rebase', WP_REST_Server::CREATABLE, 'rebase_design' ),
			array( '/resolve', WP_REST_Server::CREATABLE, 'resolve' ),
			array( '/preview', WP_REST_Server::CREATABLE, 'preview' ),
		);
		foreach ( $routes as list( $route, $methods, $callback ) ) {
			register_rest_route( $this->namespace, $route, array( 'methods' => $methods, 'callback' => array( $this, $callback ), 'permission_callback' => array( $this, 'permissions' ) ) );
		}
	}

	public function read_canvas( WP_REST_Request $request ) {
		return read_canvas( (int) $request['id'] );
	}

	public function save_canvas( WP_REST_Request $request ) {
		return save_canvas( (int) $request['id'], $request['canvas'] );
	}

	public function bootstrap() {
		$base = WP_Theme_JSON_Resolver::get_merged_data( 'theme' );
		return rest_ensure_response( array(
			'theme' => get_stylesheet(),
			'themeName' => wp_get_theme()->get( 'Name' ),
			'home' => home_url( '/' ),
			'version' => WP_Theme_JSON::LATEST_SCHEMA,
			'canUseCustomCSS' => current_user_can( 'unfiltered_html' ),
			'live' => live_design(),
			'base' => $base->get_raw_data(),
			'blocks' => array_keys( \WP_Block_Type_Registry::get_instance()->get_all_registered() ),
			'schema' => array(
				'styles' => WP_Theme_JSON::VALID_STYLES,
				'settings' => WP_Theme_JSON::VALID_SETTINGS,
				'elements' => array_keys( WP_Theme_JSON::ELEMENTS ),
				'elementStates' => WP_Theme_JSON::VALID_ELEMENT_PSEUDO_SELECTORS,
				'blockStates' => defined( 'WP_Theme_JSON::VALID_BLOCK_PSEUDO_SELECTORS' ) ? WP_Theme_JSON::VALID_BLOCK_PSEUDO_SELECTORS : array(),
				'breakpoints' => method_exists( WP_Theme_JSON::class, 'get_viewport_media_queries' ) ? array_keys( WP_Theme_JSON::get_viewport_media_queries( $base->get_settings()['viewport'] ?? null ) ) : array(),
			),
		) );
	}

	public function list_designs() {
		$posts = get_posts( array( 'post_type' => DESIGN_TYPE, 'post_status' => 'draft', 'numberposts' => -1, 'orderby' => 'modified', 'meta_key' => '_wpigma_theme', 'meta_value' => get_stylesheet() ) );
		return rest_ensure_response( array_map( static fn( $post ) => get_design( $post->ID ), $posts ) );
	}

	public function save_design( WP_REST_Request $request ) {
		$id = (int) $request['id'];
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
		$post_id = wp_insert_post( wp_slash( array(
			'ID' => $id,
			'post_type' => DESIGN_TYPE,
			'post_status' => 'draft',
			'post_title' => $name,
			'post_content' => encode_document( $doc ),
			'meta_input' => array( '_wpigma_theme' => get_stylesheet(), '_wpigma_base' => $base ),
		) ), true );
		return is_wp_error( $post_id ) ? $post_id : rest_ensure_response( get_design( $post_id ) );
	}

	public function delete_design( WP_REST_Request $request ) {
		$design = get_design( (int) $request['id'] );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
		if ( $design['revision'] !== $request['revision'] ) {
			return new WP_Error( 'wpigma_conflict', __( 'This draft has changed. Reload it before deleting.', 'wpigma' ), array( 'status' => 409 ) );
		}
		if ( ! wp_trash_post( $design['id'] ) ) {
			return new WP_Error( 'wpigma_delete_failed', __( 'Could not delete the workspace.', 'wpigma' ), array( 'status' => 500 ) );
		}
		return rest_ensure_response( array( 'deleted' => true ) );
	}

	/** Explicitly acknowledge a new live baseline before replacing it. */
	public function rebase_design( WP_REST_Request $request ) {
		$design = get_design( (int) $request['id'] );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
		$live = live_design();
		if ( $design['revision'] !== $request['revision'] || $live['revision'] !== $request['liveRevision'] ) {
			return new WP_Error( 'wpigma_conflict', __( 'The workspace or live design changed. Review the latest version first.', 'wpigma' ), array( 'status' => 409 ) );
		}
		update_post_meta( $design['id'], '_wpigma_base', $live['revision'] );
		return rest_ensure_response( array( 'design' => get_design( $design['id'] ), 'live' => $live ) );
	}

	public function publish_design( WP_REST_Request $request ) {
		$design = get_design( (int) $request['id'] );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
		$live = live_design();
		if ( $design['revision'] !== $request['revision'] || $design['baseRevision'] !== $live['revision'] ) {
			return new WP_Error( 'wpigma_conflict', __( 'The live design or workspace has changed. Publishing has been blocked to protect newer changes.', 'wpigma' ), array( 'status' => 409 ) );
		}
		$doc = parse_document( $design['document'] );
		if ( is_wp_error( $doc ) ) {
			return $doc;
		}
		if ( ! $live['id'] ) {
			return new WP_Error( 'wpigma_no_global_styles', __( 'WordPress could not locate the native Global Styles record.', 'wpigma' ), array( 'status' => 409 ) );
		}
		// Use the native REST controller, including its permissions, CSS validation and post filters.
		$native = new WP_REST_Request( 'POST', '/wp/v2/global-styles/' . $live['id'] );
		$native->set_header( 'Content-Type', 'application/json' );
		$native->set_body( encode_document( (object) array( 'styles' => $doc->styles, 'settings' => $doc->settings ) ) );
		$result = rest_do_request( $native );
		if ( $result->is_error() ) {
			return $result;
		}
		wp_clean_theme_json_cache();
		$updated = live_design();
		update_post_meta( $design['id'], '_wpigma_base', $updated['revision'] );
		return rest_ensure_response( array( 'live' => $updated, 'design' => get_design( $design['id'] ) ) );
	}

	public function resolve( WP_REST_Request $request ) {
		$doc = parse_document( $request['document'] );
		return is_wp_error( $doc ) ? $doc : rest_ensure_response( resolve_design( $doc ) );
	}

	public function preview( WP_REST_Request $request ) {
		$doc = parse_document( $request['document'] );
		if ( is_wp_error( $doc ) ) {
			return $doc;
		}
		return create_preview( $doc, (string) $request['url'], $request['fragment'], $request['template'] );
	}
}
