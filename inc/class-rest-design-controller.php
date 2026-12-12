<?php
/**
 * Authenticated design workspace REST endpoints.
 *
 * @package pigment
 */

namespace Pigment;

use WP_Error;
use WP_REST_Controller;
use WP_REST_Request;
use WP_REST_Server;

/**
 * Expose permission-checked REST endpoints for style drafts and canvas state.
 */
class REST_Design_Controller extends WP_REST_Controller {
	/**
	 * Initialise the REST namespace.
	 */
	public function __construct() {
		$this->namespace = 'pigment/v1';
	}

	/**
	 * Check access to the design endpoints.
	 *
	 * @param WP_REST_Request $request Incoming REST request.
	 * @return bool Whether the caller may use the endpoints.
	 */
	public function permissions( $request ): bool {
		return current_user_can( 'edit_theme_options' ) && wp_is_block_theme();
	}

	/**
	 * Register the design and canvas REST routes.
	 */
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
			array( '/resolve', WP_REST_Server::CREATABLE, 'resolve' ),
			array( '/preview', WP_REST_Server::CREATABLE, 'preview' ),
		);
		foreach ( $routes as list( $route, $methods, $callback ) ) {
			register_rest_route(
				$this->namespace,
				$route,
				array(
					'methods'             => $methods,
					'callback'            => array( $this, $callback ),
					'permission_callback' => array( $this, 'permissions' ),
				)
			);
		}
	}

	/**
	 * Read the canvas for the requested draft.
	 *
	 * @param WP_REST_Request $request Canvas read request.
	 * @return \WP_REST_Response|WP_Error Canvas response or an error.
	 */
	public function read_canvas( WP_REST_Request $request ) {
		return $request->get_param( 'snapshot' ) ? rest_ensure_response( get_canvas_snapshot( (int) $request['id'] ) ) : read_canvas( (int) $request['id'] );
	}

	/**
	 * Validate and save the requested canvas.
	 *
	 * @param WP_REST_Request $request Canvas write request.
	 * @return \WP_REST_Response|WP_Error Saved canvas response or an error.
	 */
	public function save_canvas( WP_REST_Request $request ) {
		return rest_ensure_response( save_canvas( (int) $request['id'], $request['canvas'], $request['expectedRevision'] ) );
	}

	/**
	 * Return theme context and preview availability.
	 *
	 * @return \WP_REST_Response Theme context response.
	 */
	public function bootstrap() {
		return rest_ensure_response(
			array_merge(
				theme_context(),
				array(
					'sitePreviewAvailable' => site_preview_available(),
					'sitePreviewStart'     => site_preview_available() ? site_preview_action_url( 'start' ) : '',
					'sitePreviewStop'      => site_preview_action_url( 'stop' ),
				)
			)
		);
	}

	/**
	 * List drafts for the active theme.
	 *
	 * @return \WP_REST_Response Draft list response.
	 */
	public function list_designs() {
		return rest_ensure_response( list_style_drafts() );
	}

	/**
	 * Create or update a draft using the shared domain service.
	 *
	 * @param WP_REST_Request $request Draft write request.
	 * @return \WP_REST_Response|WP_Error Saved draft response or an error.
	 */
	public function save_design( WP_REST_Request $request ) {
		return rest_ensure_response( save_design( $request->get_params() ) );
	}

	/**
	 * Trash a draft only if its revision matches.
	 *
	 * @param WP_REST_Request $request Draft deletion request.
	 * @return \WP_REST_Response|WP_Error Deletion response or an error.
	 */
	public function delete_design( WP_REST_Request $request ) {
		$design = get_design( (int) $request['id'] );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
		if ( $design['revision'] !== $request['revision'] ) {
			return new WP_Error( 'pigment_conflict', __( 'This draft has changed. Reload it before deleting.', 'pigment' ), array( 'status' => 409 ) );
		}
		if ( ! wp_trash_post( $design['id'] ) ) {
			return new WP_Error( 'pigment_delete_failed', __( 'Could not delete the design.', 'pigment' ), array( 'status' => 500 ) );
		}
		return rest_ensure_response( array( 'deleted' => true ) );
	}

	/**
	 * Publish a revision-checked native draft without copying or rewriting its content.
	 *
	 * @param WP_REST_Request $request Publication request.
	 * @return \WP_REST_Response|WP_Error Publication response or an error.
	 */
	public function publish_design( WP_REST_Request $request ) {
		wp_clean_theme_json_cache();
		$design = get_design( (int) $request['id'] );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
		$live = live_design();
		if ( ! $live['id'] || $design['revision'] !== $request['revision'] || $live['revision'] !== $request['liveRevision'] ) {
			return new WP_Error( 'pigment_conflict', __( 'The draft or live design changed. Review the latest designs before publishing.', 'pigment' ), array( 'status' => 409 ) );
		}
		// Promote before demoting so failure to promote leaves live styles intact.
		$promoted = wp_update_post(
			array(
				'ID'            => $design['id'],
				'post_status'   => 'publish',
				'post_date'     => current_time( 'mysql' ),
				'post_date_gmt' => current_time( 'mysql', true ),
			),
			true
		);
		if ( is_wp_error( $promoted ) || ! $promoted || 'publish' !== get_post_status( $design['id'] ) ) {
			return new WP_Error( 'pigment_publish_failed', __( 'Could not publish the design.', 'pigment' ), array( 'status' => 500 ) );
		}
		foreach ( native_design_posts( 'publish' ) as $post ) {
			if ( $post->ID === $design['id'] ) {
				continue;
			}
			$changed = wp_update_post(
				array(
					'ID'          => $post->ID,
					'post_status' => 'draft',
				),
				true
			);
			if ( is_wp_error( $changed ) || ! $changed || 'draft' !== get_post_status( $post->ID ) ) {
				wp_clean_theme_json_cache();
				return new WP_Error( 'pigment_publish_failed', __( 'Could not demote an earlier design. Reload and verify the live design.', 'pigment' ), array( 'status' => 500 ) );
			}
		}
		wp_clean_theme_json_cache();
		$updated = live_design();
		if ( $updated['id'] !== $design['id'] || 1 !== count( native_design_posts( 'publish' ) ) ) {
			return new WP_Error( 'pigment_publish_conflict', __( 'Could not verify the live design. Reload before making further changes.', 'pigment' ), array( 'status' => 409 ) );
		}
		return rest_ensure_response(
			array(
				'live'    => $updated,
				'design'  => $updated,
				'designs' => list_style_drafts(),
			)
		);
	}

	/**
	 * Resolve a candidate user layer through WordPress.
	 *
	 * @param WP_REST_Request $request Style resolution request.
	 * @return \WP_REST_Response|WP_Error Resolved styles or an error.
	 */
	public function resolve( WP_REST_Request $request ) {
		$doc = parse_document( $request['document'] );
		return is_wp_error( $doc ) ? $doc : rest_ensure_response( resolve_design( $doc ) );
	}

	/**
	 * Create a request-scoped preview for a candidate user layer.
	 *
	 * @param WP_REST_Request $request Preview creation request.
	 * @return \WP_REST_Response|WP_Error Preview response or an error.
	 */
	public function preview( WP_REST_Request $request ) {
		$doc = parse_document( $request['document'] );
		if ( is_wp_error( $doc ) ) {
			return $doc;
		}
		return create_preview( $doc, (string) $request['url'], $request['fragment'], $request['template'] );
	}
}
