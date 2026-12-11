import { test, expect } from '@playwright/test';

test( 'published Playground homepage frame contains the native page template', async ( { page }, testInfo ) => {
	const ref = process.env.PLAYGROUND_BUILD_REF;
	if ( ! /^[a-f0-9]{40}$/.test( ref || '' ) ) {
		throw new Error( 'Set PLAYGROUND_BUILD_REF to the published playground-build commit SHA.' );
	}
	const bundle = `https://raw.githubusercontent.com/g-elwell/wpigma/${ ref }/playground.zip`;
	const url = `https://playground.wordpress.net/?blueprint-url=${ encodeURIComponent( bundle ) }`;
	page.on( 'pageerror', ( error ) => console.log( 'Browser error:', error.message ) );
	console.log( 'Testing published bundle:', bundle );
	await page.goto( url, { waitUntil: 'domcontentloaded' } );

	// Playground serves WordPress inside a separate, service-worker-backed frame.
	// Do not assume its origin, nesting depth or generated scope.
	let admin;
	await expect.poll( async () => {
		for ( const frame of page.frames() ) {
			if ( await frame.locator( '#wpigma-root .wpigma-preview-card' ).count().catch( () => 0 ) ) {
				admin = frame;
				return true;
			}
		}
		return false;
	}, { timeout: 180000, message: 'Pigment must open with a preview frame' } ).toBe( true );

	const card = admin.locator( '.wpigma-preview-card' ).filter( {
		has: admin.locator( '.wpigma-frame-name' ).getByText( 'Homepage', { exact: true } ),
	} );
	await expect( card ).toHaveCount( 1 );
	const iframe = card.locator( 'iframe[title="Front-end preview"]' );
	await expect( iframe ).toBeVisible();
	const front = card.frameLocator( 'iframe[title="Front-end preview"]' );
	await expect( front.getByRole( 'heading', { name: 'Design with intention.' } ) ).toBeVisible();
	await page.screenshot( { path: testInfo.outputPath( 'homepage.png' ) } );

	// The expected content alone is insufficient: require the actual theme template
	// parts, not the application's frame header or a content-only BlockPreview.
	const header = front.locator( '.wp-site-blocks header' ).first();
	const footer = front.locator( '.wp-site-blocks footer' ).last();
	await expect( header, 'Native theme header is missing' ).toBeVisible();
	await expect( footer, 'Native theme footer is missing' ).toBeVisible();
	await footer.scrollIntoViewIfNeeded();
	await page.screenshot( { path: testInfo.outputPath( 'homepage-footer.png' ) } );
} );
