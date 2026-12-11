import { test, expect } from '@playwright/test';

test( 'Playground homepage frame contains the native page template', async ( { page }, testInfo ) => {
	const ref = process.env.PLAYGROUND_BUILD_REF;
	const candidate = process.env.PLAYGROUND_CANDIDATE_BUNDLE;
	let bundle;
	if ( candidate ) {
		// Serve the exact CI-built bundle to Playground without publishing an
		// unmerged branch or relying on a mutable public preview URL.
		bundle = 'https://wpigma-candidate.invalid/playground.zip';
		await page.context().route( bundle, ( route ) =>
			route.fulfill( {
				path: candidate,
				contentType: 'application/zip',
				headers: { 'access-control-allow-origin': '*' },
			} )
		);
	} else {
		if ( ! /^[a-f0-9]{40}$/.test( ref || '' ) ) {
			throw new Error( 'Set PLAYGROUND_BUILD_REF or PLAYGROUND_CANDIDATE_BUNDLE.' );
		}
		bundle = `https://raw.githubusercontent.com/g-elwell/wpigma/${ ref }/playground.zip`;
	}
	const url = `https://playground.wordpress.net/?blueprint-url=${ encodeURIComponent( bundle ) }`;
	page.on( 'pageerror', ( error ) => console.log( 'Browser error:', error.message ) );
	console.log( 'Testing bundle:', candidate || bundle );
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
		has: admin.locator( '.wpigma-frame-name', { hasText: /^Homepage$/ } ),
	} );
	console.log( 'Loaded frames:', await admin.locator( '.wpigma-frame-name' ).allTextContents() );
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
	console.log( 'Template landmarks:', await front.locator( 'body' ).evaluate( ( body ) => ( {
		headers: body.querySelectorAll( '.wp-site-blocks header' ).length,
		footers: body.querySelectorAll( '.wp-site-blocks footer' ).length,
		templateParts: body.querySelectorAll( '[data-wpigma-block="core/template-part"]' ).length,
		bodyClass: body.className,
		viewportHeight: body.ownerDocument.defaultView.innerHeight,
		documentHeight: body.ownerDocument.documentElement.scrollHeight,
	} ) ) );
	await expect( header, 'Native theme header is missing' ).toBeVisible();
	await expect( footer, 'Native theme footer is missing' ).toBeVisible();
	await footer.scrollIntoViewIfNeeded();
	await page.screenshot( { path: testInfo.outputPath( 'homepage-footer.png' ) } );
} );
