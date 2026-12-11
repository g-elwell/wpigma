<?php
/**
 * Plugin Name: Pigment
 * Description: A visual design environment for WordPress block themes.
 * Version: 0.2.0
 * Requires at least: 7.1
 * Requires PHP: 8.0
 * License: GPL v2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: wpigma
 *
 * @package wpigma
 */

namespace WPigma;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'WPIGMA_FILE', __FILE__ );
require_once __DIR__ . '/inc/designs.php';
require_once __DIR__ . '/inc/abilities.php';
require_once __DIR__ . '/inc/canvas.php';
require_once __DIR__ . '/inc/class-rest-design-controller.php';
require_once __DIR__ . '/inc/preview.php';
require_once __DIR__ . '/inc/site-preview.php';
require_once __DIR__ . '/inc/admin.php';

add_action( 'init', __NAMESPACE__ . '\\register_designs' );
add_filter( 'rest_request_before_callbacks', __NAMESPACE__ . '\\guard_native_draft_rest', 10, 3 );
add_action( 'init', __NAMESPACE__ . '\\enable_preview', 0 );
add_action( 'parse_request', __NAMESPACE__ . '\\enable_site_preview', 0 );
add_action( 'admin_post_wpigma_start_site_preview', __NAMESPACE__ . '\\start_site_preview' );
add_action( 'admin_post_wpigma_stop_site_preview', __NAMESPACE__ . '\\stop_site_preview' );
add_action(
	'rest_api_init',
	static function () {
		( new REST_Design_Controller() )->register_routes();
	}
);
add_action( 'wp_abilities_api_categories_init', __NAMESPACE__ . '\\register_ability_category' );
add_action( 'wp_abilities_api_init', __NAMESPACE__ . '\\register_abilities' );
add_action( 'admin_menu', __NAMESPACE__ . '\\register_admin_page' );
