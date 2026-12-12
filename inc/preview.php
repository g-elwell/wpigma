<?php
/**
 * Request-scoped front-end previews. Never writes the live styles record.
 *
 * @package pigment
 */

namespace Pigment;

use WP_Error;
use WP_Theme_JSON_Data;

/**
 * Accept only URLs on the public site, not privileged or REST endpoints.
 *
 * @param string $url Candidate front-end URL.
 * @return string|WP_Error Validated URL or an error.
 */
function preview_url( string $url ) {
	$home  = wp_parse_url( home_url( '/' ) );
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) || empty( $parts['host'] ) || ( isset( $parts['user'] ) || isset( $parts['pass'] ) ) || strtolower( $parts['host'] ) !== strtolower( $home['host'] ) || ( $parts['scheme'] ?? '' ) !== $home['scheme'] || ( $parts['port'] ?? null ) !== ( $home['port'] ?? null ) ) {
		return new WP_Error( 'pigment_preview_url', __( 'Enter an absolute URL on this site.', 'pigment' ), array( 'status' => 400 ) );
	}
	$path  = rawurldecode( $parts['path'] ?? '/' );
	$query = array();
	parse_str( $parts['query'] ?? '', $query );
	if ( ! str_starts_with( $path, $home['path'] ?? '/' ) || preg_match( '~(?:^|/)(?:wp-admin|wp-login\.php|wp-json|xmlrpc\.php|wp-cron\.php|wp-comments-post\.php)(?:/|$)~i', $path ) || preg_match( '~(?:^|/)\.\.(?:/|$)~', $path ) || isset( $query['rest_route'] ) || isset( $query['action'] ) || isset( $query['_wpnonce'] ) ) {
		return new WP_Error( 'pigment_preview_url', __( 'Only public front-end routes can be previewed.', 'pigment' ), array( 'status' => 400 ) );
	}
	return remove_query_arg( 'pigment_preview', $url );
}

/**
 * Create a short-lived preview token bound to the current user and theme.
 *
 * @param object      $document Validated user-layer document.
 * @param string      $url      Public front-end URL.
 * @param string|null $fragment Optional block markup.
 * @param string|null $template Optional active-theme template identifier.
 * @return \WP_REST_Response|WP_Error Preview URL response or an error.
 */
function create_preview( $document, string $url, $fragment = null, $template = null ) {
	$url = preview_url( $url );
	if ( is_wp_error( $url ) ) {
		return $url;
	}
	if ( null !== $fragment && ( ! is_string( $fragment ) || strlen( $fragment ) > 262144 ) ) {
		return new WP_Error( 'pigment_fragment_invalid', __( 'Preview blocks must be under 256 KB.', 'pigment' ), array( 'status' => 400 ) );
	}
	if ( null !== $template ) {
		if ( ! is_string( $template ) || ! str_starts_with( $template, get_stylesheet() . '//' ) ) {
			return new WP_Error( 'pigment_template_invalid', __( 'Template not found for the active theme.', 'pigment' ), array( 'status' => 404 ) );
		}
		$selected = get_block_template( $template );
		if ( ! $selected ) {
			return new WP_Error( 'pigment_template_invalid', __( 'Template not found for the active theme.', 'pigment' ), array( 'status' => 404 ) );
		}
		$fragment = $selected->content;
	}
	if ( null !== $fragment && ! current_user_can( 'unfiltered_html' ) ) {
		$fragment = filter_block_content( wp_kses_post( $fragment ), 'post' );
	}
	$token = wp_generate_password( 40, false, false );
	if ( ! set_transient(
		'pigment_' . $token,
		array(
			'user'     => get_current_user_id(),
			'theme'    => get_stylesheet(),
			'document' => encode_document( $document ),
			'fragment' => $fragment,
		),
		10 * MINUTE_IN_SECONDS
	) ) {
		return new WP_Error( 'pigment_preview_storage', __( 'Could not start the preview.', 'pigment' ), array( 'status' => 500 ) );
	}
	return rest_ensure_response( array( 'url' => add_query_arg( 'pigment_preview', $token, $url ) ) );
}

/** Apply the draft only within an authorised, non-cacheable preview request. */
function enable_preview(): void {
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only preview; token is verified against the authenticated user and theme below.
	if ( ! isset( $_GET['pigment_preview'] ) ) {
		return;
	}
	// A page cache or CDN must also bypass this query parameter before WordPress boots.
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	nocache_headers();
	header( 'Referrer-Policy: no-referrer' );
	header( 'X-Robots-Tag: noindex, nofollow' );
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only preview token; verified against the authenticated user and theme below.
	$token   = is_string( $_GET['pigment_preview'] ) ? sanitize_text_field( wp_unslash( $_GET['pigment_preview'] ) ) : '';
	$preview = preg_match( '/^[a-zA-Z0-9]{40}$/D', $token ) ? get_transient( 'pigment_' . $token ) : false;
	if ( is_admin() || ! is_user_logged_in() || ! current_user_can( 'edit_theme_options' ) || ! is_array( $preview ) || get_current_user_id() !== $preview['user'] || get_stylesheet() !== $preview['theme'] ) {
		wp_die( esc_html__( 'This design preview is unavailable or has expired.', 'pigment' ), '', array( 'response' => 403 ) );
	}
	$document = parse_document( $preview['document'] );
	if ( is_wp_error( $document ) ) {
		wp_die( esc_html__( 'Invalid preview document.', 'pigment' ), '', array( 'response' => 400 ) );
	}
	wp_cache_add_non_persistent_groups( array( 'theme_json' ) );
	wp_clean_theme_json_cache();
	add_filter(
		'wp_theme_json_data_user',
		static function () use ( $document ) {
			return new WP_Theme_JSON_Data( native_preview_data( $document ), 'custom' );
		},
		PHP_INT_MAX
	);
	if ( isset( $preview['fragment'] ) ) {
		add_filter(
			'template_include',
			static function () use ( $preview ) {
				// Use the native block template canvas with the current URL's query context.
				$GLOBALS['_wp_current_template_content'] = $preview['fragment'];
				$GLOBALS['_wp_current_template_id']      = null;
				return ABSPATH . WPINC . '/template-canvas.php';
			},
			PHP_INT_MAX
		);
	}
	add_filter(
		'render_block',
		static function ( $html, $block ) {
			if ( empty( $block['blockName'] ) || '' === $html ) {
				return $html; }
			$processor = new \WP_HTML_Tag_Processor( $html );
			if ( $processor->next_tag() ) {
				if ( ! $processor->get_attribute( 'data-pigment-block' ) ) {
					$processor->set_attribute( 'data-pigment-block', $block['blockName'] ); }
				return $processor->get_updated_html();
			}
			return $html;
		},
		10,
		2
	);
	add_filter( 'redirect_canonical', '__return_false' );
	add_filter( 'show_admin_bar', '__return_false' );
	add_action( 'send_headers', 'nocache_headers', PHP_INT_MAX );
	// Preview is deliberately read-only; choose another page in the parent application.
	add_action(
		'wp_footer',
		static function () {
			wp_print_inline_script_tag( "document.addEventListener('click',function(e){if(e.target.closest('a'))e.preventDefault();},true);document.addEventListener('submit',function(e){e.preventDefault();},true);" );
		},
		PHP_INT_MAX
	);
}
