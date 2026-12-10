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
			'label'           => __( 'Design workspaces', 'wpigma' ),
			'public'          => false,
			'show_ui'         => false,
			'show_in_rest'    => false,
			'supports'        => array( 'title', 'editor', 'revisions' ),
			'capability_type' => 'post',
			'map_meta_cap'    => true,
		)
	);
}

/** Encode JSON safely for post storage, preserving object and array shapes. */
function encode_document( $value ): string {
	return (string) wp_json_encode( $value, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP );
}

/** Validate a user-layer document, without silently discarding unknown properties. */
function parse_document( $json ) {
	if ( ! is_string( $json ) || strlen( $json ) > 1048576 ) {
		return new WP_Error( 'wpigma_document_size', __( 'Design must be JSON under 1 MB.', 'wpigma' ), array( 'status' => 400 ) );
	}
	try {
		$value = json_decode( $json, false, 64, JSON_THROW_ON_ERROR );
	} catch ( \JsonException $error ) {
		return new WP_Error( 'wpigma_invalid_json', __( 'Invalid design JSON.', 'wpigma' ), array( 'status' => 400 ) );
	}
	if ( ! is_object( $value ) || ! isset( $value->version ) || ! is_int( $value->version ) || $value->version !== WP_Theme_JSON::LATEST_SCHEMA || ! isset( $value->settings, $value->styles ) || ! is_object( $value->settings ) || ! is_object( $value->styles ) || array_diff( array_keys( get_object_vars( $value ) ), array( 'version', 'settings', 'styles' ) ) ) {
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
	$id = WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
	$post = $id ? get_post( $id ) : null;
	$raw = $post ? json_decode( $post->post_content ) : null;
	$document = (object) array(
		'version'  => WP_Theme_JSON::LATEST_SCHEMA,
		'settings' => (object) ( $raw->settings ?? array() ),
		'styles'   => (object) ( $raw->styles ?? array() ),
	);
	// Migrate older documents through WordPress before editing.
	if ( isset( $raw->version ) && $raw->version !== WP_Theme_JSON::LATEST_SCHEMA ) {
		$migrated = ( new WP_Theme_JSON( json_decode( encode_document( $raw ), true ), 'custom' ) )->get_raw_data();
		$document->settings = (object) ( $migrated['settings'] ?? array() );
		$document->styles = (object) ( $migrated['styles'] ?? array() );
	}
	$json = encode_document( $document );
	return array(
		'id'       => (int) $id,
		'document' => $json,
		'revision' => hash( 'sha256', get_stylesheet() . ':' . ( $post->post_content ?? '' ) ),
	);
}

/** Retrieve a workspace, restricted to the active theme. */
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

/** Resolve an alternative user layer through the native rendering engine. */
function resolve_design( $document ): array {
	$base = WP_Theme_JSON_Resolver::get_merged_data( 'theme' );
	$raw = native_preview_data( $document );
	$base->merge( new WP_Theme_JSON( $raw, 'custom' ) );
	return array(
		'config' => $base->get_raw_data(),
		'css'    => $base->get_stylesheet(),
	);
}

/** Apply the same capability-dependent CSS sanitisation as native Global Styles. */
function native_preview_data( $document ): array {
	$raw = json_decode( encode_document( $document ), true );
	return current_user_can( 'unfiltered_html' ) ? $raw : WP_Theme_JSON::remove_insecure_properties( $raw, 'custom' );
}
