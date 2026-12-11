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

/**
 * Expose permission-checked REST endpoints for style drafts and canvas state.
 */
class REST_Design_Controller extends WP_REST_Controller {
	/**
	 * Initialise the REST namespace.
	 */
	public function __construct() {
		$this->namespace = 'wpigma/v1';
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
			array( '/designs/(?P<id>\d+)/rebase', WP_REST_Server::CREATABLE, 'rebase_design' ),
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
		return rest_ensure_response( 'live' === $request['status'] ? save_live_design( $request->get_params() ) : save_style_draft( $request->get_params() ) );
	}

	/**
	 * Trash a draft only if its revision matches.
	 *
	 * @param WP_REST_Request $request Draft deletion request.
	 * @return \WP_REST_Response|WP_Error Deletion response or an error.
	 */
	public function delete_design( WP_REST_Request $request ) {
		return with_design_lock(
			static function () use ( $request ) {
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
		);
	}

	/**
	 * Explicitly acknowledge a new live baseline before replacing it.
	 *
	 * @param WP_REST_Request $request Draft and live revision acknowledgement request.
	 * @return \WP_REST_Response|WP_Error Updated draft or an error.
	 */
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
		return rest_ensure_response(
			array(
				'design' => get_design( $design['id'] ),
				'live'   => $live,
			)
		);
	}

	/**
	 * Publish a revision-checked draft through the native Global Styles controller.
	 *
	 * @param WP_REST_Request $request Publication request.
	 * @return \WP_REST_Response|WP_Error Publication response or an error.
	 */
	public function publish_design( WP_REST_Request $request ) {
		return rest_ensure_response(
			with_design_lock(
				static function () use ( $request ) {
					$design = get_design( (int) $request['id'] );
					if ( is_wp_error( $design ) ) {
						return $design;
					}
					$live = live_design();
					if ( ! $live['id'] || $design['revision'] !== $request['revision'] || $live['revision'] !== $request['liveRevision'] ) {
						return new WP_Error( 'wpigma_conflict', __( 'The draft or live design changed. Review the latest designs before publishing.', 'wpigma' ), array( 'status' => 409 ) );
					}
					// Legacy drafts are migrated only on explicit write; keep the original ID.
					if ( DESIGN_TYPE === get_post_type( $design['id'] ) ) {
						$design = save_style_draft_unlocked( $design );
						if ( is_wp_error( $design ) ) {
							return $design;
						}
					}
					$doc = parse_document( $design['document'] );
					if ( is_wp_error( $doc ) ) {
						return $doc;
					}
					$result = write_native_styles( $design['id'], $doc, $design['name'] );
					if ( is_wp_error( $result ) ) {
						return $result;
					}
					// Publishing first avoids a window with no live styles. Revert the
					// transition on failure; do not demote other themes' records.
					$previous = native_design_posts( 'publish' );
					$promoted = wp_update_post(
						array(
							'ID'            => $design['id'],
							'post_status'   => 'publish',
							'post_date'     => current_time( 'mysql' ),
							'post_date_gmt' => current_time( 'mysql', true ),
						),
						true
					);
					if ( is_wp_error( $promoted ) || ! $promoted ) {
						return new WP_Error( 'wpigma_publish_failed', __( 'Could not promote the design. Existing live styles were retained.', 'wpigma' ), array( 'status' => 500 ) );
					}
					$demoted = array();
					foreach ( $previous as $post ) {
						$changed = wp_update_post( array( 'ID' => $post->ID, 'post_status' => 'draft' ), true );
						if ( is_wp_error( $changed ) || ! $changed ) {
							foreach ( $demoted as $old ) {
								wp_update_post( array( 'ID' => $old, 'post_status' => 'publish' ), true );
							}
							wp_update_post( array( 'ID' => $design['id'], 'post_status' => 'draft' ), true );
							wp_clean_theme_json_cache();
							return new WP_Error( 'wpigma_publish_failed', __( 'Could not complete publication. Reload and verify the live design.', 'wpigma' ), array( 'status' => 500 ) );
						}
						$demoted[] = $post->ID;
					}
					wp_clean_theme_json_cache();
					$updated = live_design();
					$published = native_design_posts( 'publish' );
					if ( $updated['id'] !== $design['id'] || 1 !== count( $published ) ) {
						return new WP_Error( 'wpigma_publish_conflict', __( 'Could not verify the live design. Reload before making further changes.', 'wpigma' ), array( 'status' => 409 ) );
					}
					return array(
						'live'    => $updated,
						'design'  => $updated,
						'designs' => list_style_drafts(),
					);
				}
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
