<?php
// Offline unit smoke test; intentionally does not load or simulate WordPress rendering.
class WP_Error {
	public function __construct( public $code, public $message, public $data ) {}
}
class WP_Theme_JSON { const LATEST_SCHEMA = 3; }
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function __( $text, $domain = '' ) { return $text; }
function wp_json_encode( $value, $flags = 0 ) { return json_encode( $value, $flags ); }
function wp_parse_url( $url ) { return parse_url( $url ); }
function home_url( $path ) { return 'https://example.test' . $path; }
function remove_query_arg( $name, $url ) { return $url; }
require __DIR__ . '/../inc/designs.php';
require __DIR__ . '/../inc/preview.php';
function check( $value, $message ) { if ( ! $value ) { throw new RuntimeException( $message ); } echo "PASS: $message\n"; }
$valid = '{"version":3,"settings":{},"styles":{"unknown":{"value":1}}}';
check( is_object( Pigment\parse_document( $valid ) ) && ! ( Pigment\parse_document( $valid ) instanceof WP_Error ), 'Valid user layer accepted' );
check( Pigment\parse_document( '{"version":3,"settings":[],"styles":{}}' ) instanceof WP_Error, 'Invalid object shape rejected' );
check( Pigment\parse_document( '{"version":2,"settings":{},"styles":{}}' ) instanceof WP_Error, 'Older schema rejected rather than silently modified' );
check( Pigment\parse_document( '{"version":3,"settings":{},"styles":{"css":"</style><script>"}}' ) instanceof WP_Error, 'Style-tag escape rejected' );
check( Pigment\parse_document( str_repeat( 'a', 1048577 ) ) instanceof WP_Error, 'Oversized document rejected' );
check( is_string( Pigment\preview_url( 'https://example.test/article/' ) ), 'Same-site public URL accepted' );
foreach ( array( 'https://other.test/article/', 'https://example.test/wp-admin/', 'https://example.test/wp-json/wp/v2/posts', 'https://example.test/?rest_route=/wp/v2/posts', 'https://example.test/?action=delete', 'https://example.test/%2e%2e/wp-admin/', 'https://user@example.test/article/', 'http://example.test/article/' ) as $url ) {
	check( Pigment\preview_url( $url ) instanceof WP_Error, 'Rejected ' . $url );
}
function get_current_user_id() { return 1; }
function get_stylesheet() { return 'example-theme'; }
function get_user_meta( $user, $key, $single ) { return $GLOBALS['canvas_meta'] ?? ''; }
function rest_ensure_response( $value ) { return $value; }
require __DIR__ . '/../inc/canvas.php';
check( json_encode( Pigment\read_canvas( 0 ) ) === '{}', 'Missing canvas returns a non-null JSON object' );
$GLOBALS['canvas_meta'] = 'invalid';
check( Pigment\read_canvas( 0 ) instanceof WP_Error, 'Invalid saved canvas is not silently overwritten' );
unset( $GLOBALS['canvas_meta'] );
$frame = array( 'id' => 'one', 'source' => 'composition', 'renderer' => 'editor', 'width' => 390, 'height' => 844, 'x' => 32, 'y' => 32, 'name' => 'Example', 'block' => '', 'record' => '', 'post' => '', 'url' => '', 'markup' => '<!-- wp:paragraph /-->' );
$canvas = array( 'version' => 1, 'mode' => 'canvas', 'zoom' => 50, 'active' => 'one', 'frames' => array( $frame ) );
check( Pigment\validate_canvas( $canvas ) === $canvas, 'Canvas round trip preserves composition markup and viewport' );
$small_zoom = array_replace( $canvas, array( 'zoom' => 5 ) );
check( Pigment\validate_canvas( $small_zoom ) === $small_zoom, 'Small viewport zoom accepted' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'zoom' => 0 ) ) ) instanceof WP_Error, 'Zero zoom rejected' );
$auto_canvas = array_replace( $canvas, array( 'frames' => array( array_replace( $frame, array( 'heightMode' => 'auto' ) ) ) ) );
check( Pigment\validate_canvas( $auto_canvas ) === $auto_canvas, 'Auto height preference accepted without changing viewport' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'frames' => array( array_replace( $frame, array( 'heightMode' => 'invalid' ) ) ) ) ) ) instanceof WP_Error, 'Invalid height mode rejected' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'frames' => array( $frame, $frame ) ) ) ) instanceof WP_Error, 'Duplicate frame IDs rejected' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'frames' => array( array_replace( $frame, array( 'width' => 20000 ) ) ) ) ) ) instanceof WP_Error, 'Excessive viewport dimensions rejected' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'active' => 'missing' ) ) ) instanceof WP_Error, 'Missing active frame rejected' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'frames' => array(), 'active' => '' ) ) ) === array_replace( $canvas, array( 'frames' => array(), 'active' => '' ) ), 'Empty canvas accepted' );

require __DIR__ . '/../inc/abilities.php';
$document = Pigment\parse_document( '{"version":3,"settings":{"custom":{"unrelated":true}},"styles":{"typography":{"fontSize":"16px"},"color":{"text":"#000"}}}' );
$changed = Pigment\apply_style_changes( $document, array(
	array( 'operation' => 'set', 'path' => array( 'styles', 'typography', 'fontSize' ), 'valueJson' => '"18px"' ),
	array( 'operation' => 'reset', 'path' => array( 'styles', 'color', 'text' ) ),
) );
check( $changed->styles->typography->fontSize === '18px', 'Targeted change applied' );
check( ! isset( $changed->styles->color->text ) && $changed->settings->custom->unrelated === true, 'Reset preserves unrelated values' );
check( $document->styles->typography->fontSize === '16px', 'Patch does not mutate original document' );
check( Pigment\apply_style_changes( $document, array( array( 'operation' => 'set', 'path' => array( 'version', 'bad' ), 'valueJson' => '1' ) ) ) instanceof WP_Error, 'Invalid patch root rejected' );
check( Pigment\apply_style_changes( $document, array( array( 'operation' => 'set', 'path' => array( 'styles', 'color', 'text' ), 'valueJson' => 'not-json' ) ) ) instanceof WP_Error, 'Invalid patch JSON rejected' );

require __DIR__ . '/../inc/site-preview.php';
$cookie = Pigment\sign_site_preview( 42, 1600, 'session-a', 'secret' );
check( Pigment\verify_site_preview( $cookie, 'session-a', 'secret', 1000 ) === 42, 'Preview signature accepted' );
check( Pigment\verify_site_preview( $cookie, 'session-b', 'secret', 1000 ) === 0, 'Other browser login session rejected' );
foreach ( array( ' ' . $cookie, $cookie . "\n", '<b>' . $cookie . '</b>', $cookie . '.', strtoupper( $cookie ) ) as $malformed_cookie ) {
	check( Pigment\verify_site_preview( $malformed_cookie, 'session-a', 'secret', 1000 ) === 0, 'Malformed signed preview rejected without normalisation' );
}
check( Pigment\verify_site_preview( $cookie, 'session-a', 'secret', 1600 ) === 0, 'Expired preview rejected' );
check( Pigment\verify_site_preview( str_replace( '42.', '43.', $cookie ), 'session-a', 'secret', 1000 ) === 0, 'Tampered draft ID rejected' );
check( Pigment\verify_site_preview( Pigment\sign_site_preview( 42, 99999, 'session-a', 'secret' ), 'session-a', 'secret', 1000 ) === 0, 'Overlong preview lifetime rejected' );
$source = json_decode( '{"styles":{"color":{"text":null,"background":false}}}' );
check( Pigment\declared_value( $source, array( 'styles', 'color', 'text' ) ) === array( 'present' => true, 'valueJson' => 'null' ), 'Declared null is not missing' );
check( Pigment\declared_value( $source, array( 'styles', 'color', 'background' ) ) === array( 'present' => true, 'valueJson' => 'false' ), 'Declared false preserved' );
check( Pigment\declared_value( $source, array( 'styles', 'color', 'missing' ) ) === array( 'present' => false, 'valueJson' => 'null' ), 'Missing declaration distinguished' );

$initial = Pigment\initial_canvas();
check( $initial['active'] === 'homepage' && $initial['mode'] === 'canvas' && $initial['zoom'] === 35 && count( $initial['frames'] ) === 5, 'Server initial canvas selects the responsive board' );
$expected_frames = array(
	array_replace( Pigment\canvas_frame( 'homepage' ), array( 'name' => 'Homepage – Desktop', 'source' => 'url', 'renderer' => 'frontend', 'width' => 1280, 'height' => 900, 'x' => 32, 'y' => 32, 'heightMode' => 'fixed' ) ),
	array_replace( Pigment\canvas_frame( 'homepage-tablet' ), array( 'name' => 'Homepage – Tablet', 'source' => 'url', 'renderer' => 'frontend', 'width' => 768, 'height' => 1024, 'x' => 1376, 'y' => 32, 'heightMode' => 'fixed' ) ),
	array_replace( Pigment\canvas_frame( 'homepage-mobile' ), array( 'name' => 'Homepage – Mobile', 'source' => 'url', 'renderer' => 'frontend', 'width' => 390, 'height' => 844, 'x' => 2208, 'y' => 32, 'heightMode' => 'fixed' ) ),
	array_replace( Pigment\canvas_frame( 'style-guide-editor' ), array( 'name' => 'Style guide – Editor', 'source' => 'style-book', 'renderer' => 'editor', 'width' => 960, 'height' => 1500, 'x' => 32, 'y' => 1152, 'heightMode' => 'fixed' ) ),
	array_replace( Pigment\canvas_frame( 'style-guide-frontend' ), array( 'name' => 'Style guide – Front end', 'source' => 'style-book', 'renderer' => 'frontend', 'width' => 960, 'height' => 1500, 'x' => 1056, 'y' => 1152, 'heightMode' => 'fixed' ) ),
);
check( $initial['frames'] === $expected_frames, 'Server default matches browser responsive viewports and paired style guides' );
check( Pigment\validate_canvas( $initial ) === $initial, 'Server default canvas is valid' );
$changes = array(
	array( 'operation' => 'add-frame', 'frameId' => 'desktop', 'frame' => array( 'source' => 'composition', 'name' => 'Card', 'width' => 1200, 'markup' => '<!-- wp:paragraph /-->' ) ),
	array( 'operation' => 'add-frame', 'frameId' => 'mobile', 'frame' => array( 'source' => 'composition', 'name' => 'Card mobile', 'width' => 390, 'markup' => '<!-- wp:paragraph /-->' ) ),
	array( 'operation' => 'set-view', 'view' => array( 'active' => 'mobile', 'mode' => 'canvas' ) ),
);
$board = Pigment\apply_canvas_changes( $initial, $changes );
check( count( $board['frames'] ) === 7 && $board['frames'][6]['width'] === 390 && $board['active'] === 'mobile', 'Agent creates responsive composition frames' );
check( $board['frames'][5]['markup'] === $board['frames'][6]['markup'] && count( $initial['frames'] ) === 5, 'Composition markup preserved; original canvas unchanged' );
$moved = Pigment\apply_canvas_changes( $board, array( array( 'operation' => 'update-frame', 'frameId' => 'mobile', 'frame' => array( 'x' => 1300 ) ) ) );
check( $moved['frames'][5] === $board['frames'][5] && $moved['frames'][6]['markup'] === $board['frames'][6]['markup'] && $moved['frames'][6]['x'] === 1300, 'Frame patch preserves unrelated content' );
$removed = Pigment\apply_canvas_changes( $moved, array( array( 'operation' => 'remove-frame', 'frameId' => 'mobile' ) ) );
check( count( $removed['frames'] ) === 6 && $removed['active'] === $initial['active'], 'Removing active frame chooses a valid fallback' );
check( Pigment\apply_canvas_changes( $board, $changes ) instanceof WP_Error, 'Duplicate frame rejected' );
check( Pigment\apply_canvas_changes( $board, array( array( 'operation' => 'update-frame', 'frameId' => 'mobile', 'frame' => array( 'id' => 'different' ) ) ) ) instanceof WP_Error, 'Frame identity is immutable' );
check( Pigment\apply_canvas_changes( $board, array( array( 'operation' => 'update-frame', 'frameId' => 'missing', 'frame' => array( 'width' => 400 ) ) ) ) instanceof WP_Error, 'Unknown frame rejected' );
check( Pigment\apply_canvas_changes( $board, array( array( 'operation' => 'update-frame', 'frameId' => 'mobile', 'frame' => array( 'width' => 10000 ) ) ) ) instanceof WP_Error, 'Invalid viewport rejected' );
function wp_slash( $value ) { return addslashes( $value ); }
function add_user_meta( $user, $key, $value, $unique ) {
	if ( isset( $GLOBALS['canvas_meta'] ) ) { return false; }
	$GLOBALS['canvas_meta'] = stripslashes( $value );
	return true;
}
function update_user_meta( $user, $key, $value, $previous ) {
	if ( $GLOBALS['canvas_meta'] !== $previous ) { return false; }
	$GLOBALS['canvas_meta'] = stripslashes( $value );
	return true;
}
unset( $GLOBALS['canvas_meta'] );
$first = Pigment\get_canvas_snapshot( 0 );
check( $first['canvas'] === $initial && ! isset( $GLOBALS['canvas_meta'] ), 'Reading default canvas does not persist it' );
$saved = Pigment\save_canvas( 0, $board, $first['revision'] );
check( $saved['canvas'] === $board && $saved['revision'] !== $first['revision'], 'Canvas save returns new revision' );
check( Pigment\save_canvas( 0, $initial, $first['revision'] ) instanceof WP_Error, 'Stale browser or agent cannot overwrite newer canvas' );
check( Pigment\save_canvas( 0, $initial ) instanceof WP_Error, 'Unversioned write rejected' );
check( Pigment\save_canvas( 0, $moved, $saved['revision'] )['canvas'] === $moved, 'Current revision can update canvas' );

check( $first['stored'] === false && $saved['stored'] === true, 'Snapshot distinguishes unsaved default from a persisted canvas' );
check( Pigment\validate_canvas( array_replace( $canvas, array( 'frames' => array( 'named' => $frame ) ) ) ) instanceof WP_Error, 'Non-list frames rejected' );
$GLOBALS['canvas_meta'] = array( 'corrupt' => true );
check( Pigment\get_canvas_snapshot( 0 ) instanceof WP_Error, 'Corrupted non-string metadata rejected without overwrite' );
