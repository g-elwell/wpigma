const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const { readFileSync } = require( 'node:fs' );
const { join } = require( 'node:path' );

const read = ( path ) => readFileSync( join( __dirname, '..', path ), 'utf8' );

test( 'chrome font weights consume semantic tokens', () => {
	for ( const path of [ 'src/index.css', 'src/shell.css', 'src/ui/studio.css' ] ) {
		assert.doesNotMatch( read( path ), /font-weight:\s*\d+\s*;/, path );
	}
} );

test( 'Pigment type and icon dependencies are pinned and locally imported', () => {
	const { dependencies } = JSON.parse( read( 'package.json' ) );
	for ( const name of [ '@fontsource-variable/inter', 'lucide-react' ] ) {
		assert.match( dependencies[ name ], /^\d+\.\d+\.\d+$/ );
	}
	for ( const path of [ 'src/index.js', '.storybook/preview.jsx' ] ) {
		assert.ok( read( path ).includes( "import '@fontsource-variable/inter';" ), path );
	}
} );
