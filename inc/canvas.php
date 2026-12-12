<?php
/**
 * Private per-user, per-theme, per-draft canvas preferences.
 * Canvas state is not part of theme.json or the publication transaction.
 *
 * @package pigment
 */

namespace Pigment;

use WP_Error;

/**
 * Derive the user meta key for the active theme and draft.
 *
 * @param int $id Draft identifier, or zero for an unsaved draft.
 * @return string User meta key.
 */
function canvas_key( int $id ): string {
	return '_pigment_canvas_' . hash( 'sha256', get_stylesheet() . ':' . $id );
}

/**
 * Validate canvas shape and bounds without changing its contents.
 *
 * @param mixed $canvas Candidate canvas configuration.
 * @return array|WP_Error Validated canvas or an error.
 */
function validate_canvas( $canvas ) {
	if ( ! is_array( $canvas ) || ( $canvas['version'] ?? null ) !== 1 || ! in_array( $canvas['mode'] ?? '', array( 'focus', 'canvas' ), true ) || ! is_int( $canvas['zoom'] ?? null ) || $canvas['zoom'] < 10 || $canvas['zoom'] > 100 || ! is_string( $canvas['active'] ?? null ) || ! is_array( $canvas['frames'] ?? null ) || array_values( $canvas['frames'] ) !== $canvas['frames'] || count( $canvas['frames'] ) > 16 || strlen( wp_json_encode( $canvas ) ) > 1048576 ) {
		return new WP_Error( 'pigment_canvas_invalid', __( 'Invalid canvas or canvas exceeds 1 MB.', 'pigment' ), array( 'status' => 400 ) );
	}
	$ids = array();
	foreach ( $canvas['frames'] as $frame ) {
		if ( ! is_array( $frame ) || ! is_string( $frame['id'] ?? null ) || ! preg_match( '/^[a-zA-Z0-9_-]{1,64}$/D', $frame['id'] ) || isset( $ids[ $frame['id'] ] ) || ! in_array( $frame['source'] ?? '', array( 'style-book', 'block', 'composition', 'pattern', 'template', 'part', 'post', 'url' ), true ) || ! in_array( $frame['renderer'] ?? '', array( 'editor', 'frontend' ), true ) ) {
			return new WP_Error( 'pigment_frame_invalid', __( 'Invalid preview frame.', 'pigment' ), array( 'status' => 400 ) );
		}
		if ( isset( $frame['heightMode'] ) && ! in_array( $frame['heightMode'], array( 'auto', 'fixed' ), true ) ) {
			return new WP_Error( 'pigment_frame_height_mode', __( 'Invalid frame height mode.', 'pigment' ), array( 'status' => 400 ) );
		}
		$ids[ $frame['id'] ] = true;
		foreach ( array(
			'width'  => array( 240, 1920 ),
			'height' => array( 120, 2400 ),
			'x'      => array( 0, 30000 ),
			'y'      => array( 0, 30000 ),
		) as $key => $range ) {
			if ( ! is_int( $frame[ $key ] ?? null ) || $frame[ $key ] < $range[0] || $frame[ $key ] > $range[1] ) {
				return new WP_Error( 'pigment_frame_size', __( 'Invalid preview frame dimensions.', 'pigment' ), array( 'status' => 400 ) );
			}
		}
		foreach ( array( 'name', 'block', 'record', 'post', 'url', 'markup' ) as $key ) {
			if ( ! is_string( $frame[ $key ] ?? null ) ) {
				return new WP_Error( 'pigment_frame_data', __( 'Invalid frame content.', 'pigment' ), array( 'status' => 400 ) ); }
		}
	}
	if ( ( $ids && ! isset( $ids[ $canvas['active'] ] ) ) || ( ! $ids && '' !== $canvas['active'] ) ) {
		return new WP_Error( 'pigment_frame_active', __( 'Invalid active frame.', 'pigment' ), array( 'status' => 400 ) );
	}
	return $canvas;
}

/**
 * Return the initial canvas, matching the browser's default frame.
 *
 * @return array Initial canvas.
 */
function initial_canvas(): array {
	return array(
		'version' => 1,
		'mode'    => 'canvas',
		'zoom'    => 35,
		'active'  => 'homepage',
		'frames'  => array(
			array_replace(
				canvas_frame( 'homepage' ),
				array(
					'name'       => 'Homepage – Desktop',
					'source'     => 'url',
					'renderer'   => 'frontend',
					'width'      => 1280,
					'height'     => 900,
					'x'          => 32,
					'y'          => 32,
					'heightMode' => 'fixed',
				)
			),
			array_replace(
				canvas_frame( 'homepage-tablet' ),
				array(
					'name'       => 'Homepage – Tablet',
					'source'     => 'url',
					'renderer'   => 'frontend',
					'width'      => 768,
					'height'     => 1024,
					'x'          => 1376,
					'y'          => 32,
					'heightMode' => 'fixed',
				)
			),
			array_replace(
				canvas_frame( 'homepage-mobile' ),
				array(
					'name'       => 'Homepage – Mobile',
					'source'     => 'url',
					'renderer'   => 'frontend',
					'width'      => 390,
					'height'     => 844,
					'x'          => 2208,
					'y'          => 32,
					'heightMode' => 'fixed',
				)
			),
			array_replace(
				canvas_frame( 'style-guide-editor' ),
				array(
					'name'       => 'Style guide – Editor',
					'source'     => 'style-book',
					'renderer'   => 'editor',
					'width'      => 960,
					'height'     => 1500,
					'x'          => 32,
					'y'          => 1152,
					'heightMode' => 'fixed',
				)
			),
			array_replace(
				canvas_frame( 'style-guide-frontend' ),
				array(
					'name'       => 'Style guide – Front end',
					'source'     => 'style-book',
					'renderer'   => 'frontend',
					'width'      => 960,
					'height'     => 1500,
					'x'          => 1056,
					'y'          => 1152,
					'heightMode' => 'fixed',
				)
			),
		),
	);
}

/**
 * Construct a frame using the existing persisted canvas contract.
 *
 * @param string $id Frame identifier.
 * @return array Default frame.
 */
function canvas_frame( string $id ): array {
	return array(
		'id'         => $id,
		'name'       => 'Style book',
		'source'     => 'style-book',
		'renderer'   => 'editor',
		'heightMode' => 'auto',
		'width'      => 768,
		'height'     => 600,
		'x'          => 32,
		'y'          => 32,
		'block'      => 'core/heading',
		'record'     => '',
		'post'       => '',
		'url'        => '',
		'markup'     => '',
	);
}

/**
 * Read a stored canvas and its revision without creating user metadata.
 *
 * @param int $id Draft identifier, or zero for an unsaved draft.
 * @return array|WP_Error Snapshot or error.
 */
function canvas_snapshot( int $id ) {
	if ( $id < 0 || ! get_current_user_id() ) {
		return new WP_Error( 'pigment_canvas_target', __( 'A valid personal canvas is required.', 'pigment' ), array( 'status' => 400 ) );
	}
	if ( $id ) {
		$draft = get_design_record( $id );
		if ( is_wp_error( $draft ) ) {
			return $draft;
		}
	}
	$raw = get_user_meta( get_current_user_id(), canvas_key( $id ), true );
	if ( ! is_string( $raw ) ) {
		return new WP_Error( 'pigment_canvas_invalid', __( 'Saved canvas is invalid.', 'pigment' ), array( 'status' => 400 ) );
	}
	$canvas = '' === $raw ? initial_canvas() : validate_canvas( json_decode( $raw, true ) );
	if ( is_wp_error( $canvas ) ) {
		return $canvas;
	}
	return array(
		'canvas'   => $canvas,
		'revision' => hash( 'sha256', $raw ),
		'raw'      => $raw,
		'stored'   => '' !== $raw,
	);
}

/**
 * Return the public snapshot without exposing storage details.
 *
 * @param int $id Draft identifier.
 * @return array|WP_Error Canvas and revision, or error.
 */
function get_canvas_snapshot( int $id ) {
	$snapshot = canvas_snapshot( $id );
	if ( is_wp_error( $snapshot ) ) {
		return $snapshot;
	}
	unset( $snapshot['raw'] );
	return $snapshot;
}

/**
 * Legacy read shape for existing integrations.
 *
 * @param int $id Draft identifier.
 * @return \WP_REST_Response|WP_Error Canvas response or error.
 */
function read_canvas( int $id ) {
	$snapshot = canvas_snapshot( $id );
	if ( is_wp_error( $snapshot ) ) {
		return $snapshot;
	}
	return rest_ensure_response( '' === $snapshot['raw'] ? new \stdClass() : $snapshot['canvas'] );
}

/**
 * Persist only against the revision the caller actually read.
 *
 * @param int   $id Draft identifier.
 * @param mixed $canvas Candidate canvas.
 * @param mixed $expected_revision Last observed revision.
 * @return array|WP_Error Saved snapshot or error.
 */
function save_canvas( int $id, $canvas, $expected_revision = null ) {
	$snapshot = canvas_snapshot( $id );
	if ( is_wp_error( $snapshot ) ) {
		return $snapshot;
	}
	if ( ! is_string( $expected_revision ) || ! hash_equals( $snapshot['revision'], $expected_revision ) ) {
		return new WP_Error( 'pigment_canvas_conflict', __( 'The canvas has changed. Reload the saved canvas before editing.', 'pigment' ), array( 'status' => 409 ) );
	}
	$value = validate_canvas( $canvas );
	if ( is_wp_error( $value ) ) {
		return $value;
	}
	$json = encode_document( $value );
	$key  = canvas_key( $id );
	$user = get_current_user_id();
	$raw  = $snapshot['raw'];
	if ( $raw !== $json ) {
		// Use the native metadata previous-value condition for existing records.
		// The initial unique insert is optimistic; metadata has no unique database constraint.
		$saved = '' === $raw
			? add_user_meta( $user, $key, wp_slash( $json ), true )
			: update_user_meta( $user, $key, wp_slash( $json ), $raw );
		if ( ! $saved ) {
			$current = get_user_meta( $user, $key, true );
			if ( $current !== $json ) {
				return new WP_Error(
					$current !== $raw ? 'pigment_canvas_conflict' : 'pigment_canvas_save',
					__( 'Canvas could not be saved. Reload if another editor has changed it.', 'pigment' ),
					array( 'status' => $current !== $raw ? 409 : 500 )
				);
			}
		}
	}
	return array(
		'canvas'   => $value,
		'revision' => hash( 'sha256', $json ),
		'stored'   => true,
	);
}

/**
 * Apply frame-level operations to a copy of the current canvas.
 *
 * @param array $canvas Current canvas.
 * @param array $changes Ordered add, update, remove and view operations.
 * @return array|WP_Error Validated result or error; nothing is persisted here.
 */
function apply_canvas_changes( array $canvas, array $changes ) {
	if ( ! $changes || count( $changes ) > 32 ) {
		return new WP_Error( 'pigment_canvas_change', __( 'Provide between one and 32 canvas changes.', 'pigment' ), array( 'status' => 400 ) );
	}
	foreach ( $changes as $change ) {
		$operation = $change['operation'] ?? '';
		if ( 'set-view' === $operation ) {
			$view = $change['view'] ?? null;
			if ( ! is_array( $view ) || ! $view || array_diff( array_keys( $view ), array( 'mode', 'zoom', 'active' ) ) ) {
				return new WP_Error( 'pigment_canvas_change', __( 'Invalid canvas view settings.', 'pigment' ), array( 'status' => 400 ) );
			}
			$canvas = array_replace( $canvas, $view );
			continue;
		}
		$id = $change['frameId'] ?? '';
		if ( ! is_string( $id ) || ! preg_match( '/^[a-zA-Z0-9_-]{1,64}$/D', $id ) ) {
			return new WP_Error( 'pigment_canvas_change', __( 'A valid frame ID is required.', 'pigment' ), array( 'status' => 400 ) );
		}
		$index = array_search( $id, array_column( $canvas['frames'], 'id' ), true );
		if ( 'remove-frame' === $operation && false !== $index ) {
			array_splice( $canvas['frames'], $index, 1 );
			if ( $canvas['active'] === $id ) {
				$canvas['active'] = $canvas['frames'][0]['id'] ?? '';
			}
			continue;
		}
		if ( ( 'add-frame' !== $operation && 'update-frame' !== $operation ) || ( 'add-frame' === $operation && false !== $index ) || ( 'update-frame' === $operation && false === $index ) ) {
			return new WP_Error( 'pigment_canvas_change', __( 'Unknown operation, duplicate frame or missing frame.', 'pigment' ), array( 'status' => 400 ) );
		}
		$patch    = $change['frame'] ?? null;
		$defaults = canvas_frame( $id );
		unset( $defaults['id'] );
		if ( ! is_array( $patch ) || ! $patch || array_diff( array_keys( $patch ), array_keys( $defaults ) ) ) {
			return new WP_Error( 'pigment_canvas_change', __( 'Supply editable frame properties; IDs cannot be changed.', 'pigment' ), array( 'status' => 400 ) );
		}
		if ( 'add-frame' === $operation ) {
			$canvas['frames'][] = array_replace( canvas_frame( $id ), $patch );
			if ( '' === $canvas['active'] ) {
				$canvas['active'] = $id;
			}
		} else {
			$canvas['frames'][ $index ] = array_replace( $canvas['frames'][ $index ], $patch );
		}
	}
	return validate_canvas( $canvas );
}
