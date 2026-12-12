<?php
/**
 * Browser-session preview of saved native Global Styles drafts.
 *
 * @package pigment
 */

namespace Pigment;

use WP_Theme_JSON_Data;

const SITE_PREVIEW_TTL = 3600;

/** Fail closed for unverified persistent object caches. */
function site_preview_available(): bool {
	return wp_is_block_theme() && ( ! wp_using_ext_object_cache() || ( defined( 'PIGMENT_ALLOW_PERSISTENT_PREVIEW_CACHE' ) && PIGMENT_ALLOW_PERSISTENT_PREVIEW_CACHE ) );
}

/**
 * Derive the preview cookie name for the current site.
 *
 * @return string Cookie name.
 */
function site_preview_cookie_name(): string {
	return 'pigment_site_preview_' . get_current_blog_id();
}

/**
 * Sign an expiring preview payload bound to the current session.
 *
 * @param int    $id      Draft identifier.
 * @param int    $expires Expiry Unix timestamp.
 * @param string $binding Site, user, theme and session binding.
 * @param string $secret  HMAC signing secret.
 * @return string Signed payload.
 */
function sign_site_preview( int $id, int $expires, string $binding, string $secret ): string {
	$payload = $id . '.' . $expires;
	return $payload . '.' . hash_hmac( 'sha256', $payload . ':' . $binding, $secret );
}

/**
 * Verify a signed preview payload before trusting its draft identifier.
 *
 * @param string $value   Untrusted cookie payload.
 * @param string $binding Expected site, user, theme and session binding.
 * @param string $secret  HMAC signing secret.
 * @param int    $now     Current Unix timestamp.
 * @return int Verified draft identifier, or zero on failure.
 */
function verify_site_preview( string $value, string $binding, string $secret, int $now ): int {
	if ( ! preg_match( '/^([1-9][0-9]{0,17})\.([0-9]{1,12})\.([a-f0-9]{64})$/D', $value, $matches ) ) {
		return 0;
	}
	$id      = (int) $matches[1];
	$expires = (int) $matches[2];
	if ( $expires <= $now || $expires > $now + SITE_PREVIEW_TTL ) {
		return 0;
	}
	return hash_equals( sign_site_preview( $id, $expires, $binding, $secret ), $value ) ? $id : 0;
}

/**
 * Bind the preview to the current site, user, theme and login session.
 *
 * @return string Session binding.
 */
function site_preview_binding(): string {
	return get_current_blog_id() . ':' . get_current_user_id() . ':' . get_stylesheet() . ':' . wp_get_session_token();
}

/**
 * Build a nonce-protected URL for an explicit preview action.
 *
 * @param string $action Preview action, start or stop.
 * @param int    $id     Optional draft identifier.
 * @return string Admin action URL.
 */
function site_preview_action_url( string $action, int $id = 0 ): string {
	$name = 'pigment_' . $action . '_site_preview';
	$args = array(
		'action'   => $name,
		'_wpnonce' => wp_create_nonce( $name ),
	);
	if ( $id ) {
		$args['draft'] = $id;
	}
	return add_query_arg( $args, admin_url( 'admin-post.php' ) );
}

/**
 * Write a host-only cookie for the authenticated login session and active theme.
 *
 * @param string $value   Signed payload, or an empty value when clearing.
 * @param int    $expires Expiry Unix timestamp.
 * @return bool Whether the cookie header was set.
 */
function write_site_preview_cookie( string $value, int $expires ): bool {
	$path = wp_parse_url( home_url( '/' ), PHP_URL_PATH );
	$path = $path ? $path : '/';
	return setcookie(
		site_preview_cookie_name(),
		$value,
		array(
			'expires'  => $expires,
			'path'     => $path,
			'secure'   => is_ssl() || 'https' === wp_parse_url( home_url(), PHP_URL_SCHEME ),
			'httponly' => true,
			'samesite' => 'Lax',
		)
	);
}

/** Explicit nonce-protected user navigation. Never an AI write to live styles. */
function start_site_preview(): void {
	check_admin_referer( 'pigment_start_site_preview' );
	if ( ! current_user_can( 'edit_theme_options' ) || ! site_preview_available() || ! wp_get_session_token() ) {
		wp_die( esc_html__( 'Site preview is unavailable for this session or cache configuration.', 'pigment' ), '', array( 'response' => 403 ) );
	}
	$id    = isset( $_GET['draft'] ) && is_string( $_GET['draft'] ) ? absint( wp_unslash( $_GET['draft'] ) ) : 0;
	$draft = get_design( $id );
	if ( is_wp_error( $draft ) || is_wp_error( parse_document( $draft['document'] ) ) ) {
		wp_die( esc_html__( 'Style draft not found or invalid.', 'pigment' ), '', array( 'response' => 404 ) );
	}
	$expires = time() + SITE_PREVIEW_TTL;
	nocache_headers();
	if ( ! write_site_preview_cookie( sign_site_preview( $id, $expires, site_preview_binding(), wp_salt( 'auth' ) ), $expires ) ) {
		wp_die( esc_html__( 'Could not set the preview session cookie.', 'pigment' ), '', array( 'response' => 500 ) );
	}
	wp_safe_redirect( home_url( '/' ) );
	exit;
}

/**
 * End the current browser preview after verifying the action nonce.
 */
function stop_site_preview(): void {
	check_admin_referer( 'pigment_stop_site_preview' );
	nocache_headers();
	write_site_preview_cookie( '', time() - 3600 );
	wp_safe_redirect( home_url( '/' ) );
	exit;
}

/**
 * Apply only to safe front-end requests after rewrite resolution and before
 * rest_api_loaded. No admin, REST, iframe, cron, XML-RPC or write requests.
 *
 * @param \WP $wp Current WordPress request and resolved query variables.
 */
function enable_site_preview( $wp ): void {
	$name = site_preview_cookie_name();
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only request; the query parameter is only checked to exclude iframe previews.
	if ( ! isset( $_COOKIE[ $name ] ) || isset( $_GET['pigment_preview'] ) || is_admin() || wp_doing_ajax() || wp_doing_cron() || ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) || ! in_array( $_SERVER['REQUEST_METHOD'] ?? '', array( 'GET', 'HEAD' ), true ) || isset( $wp->query_vars['rest_route'] ) || isset( $wp->query_vars['feed'] ) || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
		return;
	}
	// Page caches must bypass logged-in and preview-cookie requests before PHP.
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	nocache_headers();
	if ( ! site_preview_available() || ! is_user_logged_in() || ! current_user_can( 'edit_theme_options' ) || ! wp_get_session_token() ) {
		return;
	}
	// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Signed payload must not be normalised; verify_site_preview validates its exact grammar, expiry and HMAC before use.
	$value    = is_string( $_COOKIE[ $name ] ) ? wp_unslash( $_COOKIE[ $name ] ) : '';
	$id       = verify_site_preview( $value, site_preview_binding(), wp_salt( 'auth' ), time() );
	$draft    = $id ? get_design( $id ) : null;
	$document = is_array( $draft ) ? parse_document( $draft['document'] ) : null;
	if ( ! is_object( $document ) || is_wp_error( $document ) ) {
		write_site_preview_cookie( '', time() - 3600 );
		return;
	}
	header( 'X-Robots-Tag: noindex, nofollow' );
	wp_cache_add_non_persistent_groups( array( 'theme_json' ) );
	wp_clean_theme_json_cache();
	add_filter(
		'wp_theme_json_data_user',
		static function () use ( $document ) {
			return new WP_Theme_JSON_Data( native_preview_data( $document ), 'custom' );
		},
		PHP_INT_MAX
	);
	add_action( 'send_headers', 'nocache_headers', PHP_INT_MAX );
	add_filter( 'show_admin_bar', '__return_true', PHP_INT_MAX );
	add_action(
		'admin_bar_menu',
		static function ( $bar ) use ( $draft ) {
			$bar->add_node(
				array(
					'id'    => 'pigment-site-preview',
					/* translators: %s: Name of the style draft being previewed. */
					'title' => esc_html( sprintf( __( 'Previewing draft: %s', 'pigment' ), $draft['name'] ) ),
					'href'  => admin_url( 'themes.php?page=pigment' ),
				)
			);
			$bar->add_node(
				array(
					'id'     => 'pigment-site-preview-exit',
					'parent' => 'pigment-site-preview',
					'title'  => esc_html__( 'Exit preview', 'pigment' ),
					'href'   => site_preview_action_url( 'stop' ),
				)
			);
			foreach ( list_style_drafts() as $other ) {
				if ( $draft['id'] !== $other['id'] ) {
					$bar->add_node(
						array(
							'id'     => 'pigment-site-preview-' . $other['id'],
							'parent' => 'pigment-site-preview',
							'title'  => esc_html( $other['name'] ),
							'href'   => site_preview_action_url( 'start', $other['id'] ),
						)
					);
				}
			}
		},
		90
	);
}
