<?php
/**
 * Private per-user, per-theme, per-workspace canvas preferences.
 * Canvas state is not part of theme.json or the publication transaction.
 *
 * @package wpigma
 */

namespace WPigma;

use WP_Error;

/**
 * Derive the user meta key for the active theme and draft.
 *
 * @param int $id Draft identifier, or zero for an unsaved draft.
 * @return string User meta key.
 */
function canvas_key( int $id ): string {
	return '_wpigma_canvas_' . hash( 'sha256', get_stylesheet() . ':' . $id );
}

/**
 * Validate canvas shape and bounds without changing its contents.
 *
 * @param mixed $canvas Candidate canvas configuration.
 * @return array|WP_Error Validated canvas or an error.
 */
function validate_canvas( $canvas ) {
	if ( ! is_array( $canvas ) || ( $canvas['version'] ?? null ) !== 1 || ! in_array( $canvas['mode'] ?? '', array( 'focus', 'canvas' ), true ) || ! is_int( $canvas['zoom'] ?? null ) || $canvas['zoom'] < 10 || $canvas['zoom'] > 100 || ! is_string( $canvas['active'] ?? null ) || ! is_array( $canvas['frames'] ?? null ) || count( $canvas['frames'] ) > 16 || strlen( wp_json_encode( $canvas ) ) > 1048576 ) {
		return new WP_Error( 'wpigma_canvas_invalid', __( 'Invalid canvas or canvas exceeds 1 MB.', 'wpigma' ), array( 'status' => 400 ) );
	}
	$ids = array();
	foreach ( $canvas['frames'] as $frame ) {
		if ( ! is_array( $frame ) || ! is_string( $frame['id'] ?? null ) || ! preg_match( '/^[a-zA-Z0-9_-]{1,64}$/D', $frame['id'] ) || isset( $ids[ $frame['id'] ] ) || ! in_array( $frame['source'] ?? '', array( 'style-book', 'block', 'composition', 'pattern', 'template', 'part', 'post', 'url' ), true ) || ! in_array( $frame['renderer'] ?? '', array( 'editor', 'frontend' ), true ) ) {
			return new WP_Error( 'wpigma_frame_invalid', __( 'Invalid preview frame.', 'wpigma' ), array( 'status' => 400 ) );
		}
		if ( isset( $frame['heightMode'] ) && ! in_array( $frame['heightMode'], array( 'auto', 'fixed' ), true ) ) {
			return new WP_Error( 'wpigma_frame_height_mode', __( 'Invalid frame height mode.', 'wpigma' ), array( 'status' => 400 ) );
		}
		$ids[ $frame['id'] ] = true;
		foreach ( array(
			'width'  => array( 240, 1920 ),
			'height' => array( 120, 2400 ),
			'x'      => array( 0, 30000 ),
			'y'      => array( 0, 30000 ),
		) as $key => $range ) {
			if ( ! is_int( $frame[ $key ] ?? null ) || $frame[ $key ] < $range[0] || $frame[ $key ] > $range[1] ) {
				return new WP_Error( 'wpigma_frame_size', __( 'Invalid preview frame dimensions.', 'wpigma' ), array( 'status' => 400 ) );
			}
		}
		foreach ( array( 'name', 'block', 'record', 'post', 'url', 'markup' ) as $key ) {
			if ( ! is_string( $frame[ $key ] ?? null ) ) {
				return new WP_Error( 'wpigma_frame_data', __( 'Invalid frame content.', 'wpigma' ), array( 'status' => 400 ) ); }
		}
	}
	if ( ( $ids && ! isset( $ids[ $canvas['active'] ] ) ) || ( ! $ids && '' !== $canvas['active'] ) ) {
		return new WP_Error( 'wpigma_frame_active', __( 'Invalid active frame.', 'wpigma' ), array( 'status' => 400 ) );
	}
	return $canvas;
}

/**
 * Read the current user's saved canvas.
 *
 * @param int $id Draft identifier, or zero for an unsaved draft.
 * @return \WP_REST_Response|WP_Error Canvas response or an error.
 */
function read_canvas( int $id ) {
	if ( $id ) {
		$design = get_design( $id );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
	}
	$value = get_user_meta( get_current_user_id(), canvas_key( $id ), true );
	// WP REST sends an empty body for null; apiFetch requires JSON.
	if ( '' === $value ) {
		return rest_ensure_response( new \stdClass() );
	}
	$canvas    = json_decode( $value, true );
	$validated = validate_canvas( $canvas );
	return is_wp_error( $validated ) ? $validated : rest_ensure_response( $validated );
}

/**
 * Validate and persist the current user's canvas.
 *
 * @param int $id Draft identifier, or zero for an unsaved draft.
 * @param mixed $canvas Candidate canvas configuration.
 * @return \WP_REST_Response|WP_Error Saved canvas response or an error.
 */
function save_canvas( int $id, $canvas ) {
	if ( $id ) {
		$design = get_design( $id );
		if ( is_wp_error( $design ) ) {
			return $design;
		}
	}
	$value = validate_canvas( $canvas );
	if ( is_wp_error( $value ) ) {
		return $value; }
	$json = encode_document( $value );
	$key  = canvas_key( $id );
	$user = get_current_user_id();
	if ( get_user_meta( $user, $key, true ) !== $json && ! update_user_meta( $user, $key, wp_slash( $json ) ) ) {
		return new WP_Error( 'wpigma_canvas_save', __( 'Canvas could not be saved.', 'wpigma' ), array( 'status' => 500 ) );
	}
	return rest_ensure_response( $value );
}
