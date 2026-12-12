<?php
/**
 * Admin application and WordPress block editor bootstrapping.
 *
 * @package pigment
 */

namespace Pigment;

/**
 * Register the admin page and its editor assets.
 */
function register_admin_page(): void {
	$hook = add_theme_page( __( 'Pigment', 'pigment' ), __( 'Pigment', 'pigment' ), 'edit_theme_options', 'pigment', __NAMESPACE__ . '\\render_admin' );
	add_action(
		'load-' . $hook,
		static function () {
			get_current_screen()->is_block_editor( true );
		}
	);
	add_action(
		'admin_enqueue_scripts',
		static function ( $screen ) use ( $hook ) {
			if ( $screen !== $hook || ! wp_is_block_theme() ) {
				return;
			}
			$asset_path = dirname( PIGMENT_FILE ) . '/build/index.asset.php';
			if ( ! is_readable( $asset_path ) ) {
				return;
			}
			$asset = require $asset_path;
			wp_enqueue_script( 'pigment', plugins_url( 'build/index.js', PIGMENT_FILE ), $asset['dependencies'], $asset['version'], true );
			wp_enqueue_style( 'pigment', plugins_url( 'build/index.css', PIGMENT_FILE ), array( 'wp-components', 'wp-block-editor', 'wp-block-library', 'wp-format-library' ), $asset['version'] );
			wp_set_script_translations( 'pigment', 'pigment' );
			wp_enqueue_script( 'wp-format-library' );
			wp_enqueue_media();
			wp_enqueue_script_module( '@wordpress/abilities' );
			add_filter( 'admin_body_class', static fn( $classes ) => $classes . ' pigment-fullscreen' );
			$context  = new \WP_Block_Editor_Context( array( 'name' => 'core/edit-site' ) );
			$settings = get_block_editor_settings(
				array(
					'templateLock'       => 'all',
					'richEditingEnabled' => false,
					'codeEditingEnabled' => false,
				),
				$context
			);
			// The preview supplies the candidate's stylesheet, not the live site's global CSS.
			$settings['styles'] = get_block_editor_theme_styles();
			wp_add_inline_script( 'wp-blocks', 'if (wp.blocks.unstable__bootstrapServerSideBlockDefinitions) wp.blocks.unstable__bootstrapServerSideBlockDefinitions(' . wp_json_encode( get_block_editor_server_block_settings(), JSON_HEX_TAG | JSON_HEX_AMP ) . ');', 'after' );
			wp_add_inline_script( 'pigment', 'window.pigmentAdminUrl = ' . wp_json_encode( admin_url( 'themes.php' ) ) . '; window.pigmentSettings = ' . wp_json_encode( $settings, JSON_HEX_TAG | JSON_HEX_AMP ) . ';', 'before' );
			do_action( 'enqueue_block_editor_assets' );
		}
	);
}

/**
 * Render the application mount point or an explanatory notice.
 */
function render_admin(): void {
	if ( ! wp_is_block_theme() ) {
		echo '<div class="notice notice-warning"><p>' . esc_html__( 'Pigment currently requires an active block theme.', 'pigment' ) . '</p></div>';
		return;
	}
	if ( ! is_readable( dirname( PIGMENT_FILE ) . '/build/index.asset.php' ) ) {
		echo '<div class="notice notice-error"><p>' . esc_html__( 'Pigment assets are missing. Run pnpm install and pnpm run build.', 'pigment' ) . '</p></div>';
		return;
	}
	echo '<div id="pigment-root"></div>';
}
