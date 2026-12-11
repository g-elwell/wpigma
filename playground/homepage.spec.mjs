import { test, expect } from '@playwright/test';

test( 'Playground default board compares native homepages and style guides', async ( { page }, testInfo ) => {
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

	const cardNamed = ( name ) => admin.locator( '.wpigma-preview-card' ).filter( {
		has: admin.locator( '.wpigma-frame-name', { hasText: name } ),
	} );
	const card = cardNamed( /^Homepage – Desktop$/ );
	await expect( admin.locator( '.wpigma-frame-name' ) ).toHaveText( [
		'Homepage – Desktop', 'Homepage – Tablet', 'Homepage – Mobile',
		'Style guide – Editor', 'Style guide – Front end',
	] );
	await card.scrollIntoViewIfNeeded();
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

	for ( const [ name, width ] of [ [ /^Homepage – Tablet$/, 768 ], [ /^Homepage – Mobile$/, 390 ] ] ) {
		const responsive = cardNamed( name );
		await responsive.scrollIntoViewIfNeeded();
		const responsiveFrame = responsive.locator( 'iframe[title="Front-end preview"]' );
		await expect( responsiveFrame ).toBeVisible();
		expect( await responsiveFrame.evaluate( ( node ) => node.clientWidth ) ).toBe( width );
		const native = responsive.frameLocator( 'iframe[title="Front-end preview"]' );
		await expect( native.getByRole( 'heading', { name: 'Design with intention.' } ) ).toBeVisible();
		await expect( native.locator( '.wp-site-blocks header' ).first() ).toBeVisible();
		await expect( native.locator( '.wp-site-blocks footer' ).last() ).toBeVisible();
	}

	const frontGuide = cardNamed( /^Style guide – Front end$/ );
	await frontGuide.scrollIntoViewIfNeeded();
	const guide = frontGuide.frameLocator( 'iframe[title="Front-end preview"]' );
	for ( let level = 1; level <= 6; level++ ) {
		await expect( guide.locator( 'h' + level ) ).toHaveText( 'Heading ' + level );
	}
	await expect( guide.getByText( 'an example link', { exact: true } ) ).toBeVisible();
	await expect( guide.getByText( 'Primary action', { exact: true } ) ).toBeVisible();
	await expect( guide.getByText( 'Secondary action', { exact: true } ) ).toBeVisible();

	const editorGuide = cardNamed( /^Style guide – Editor$/ );
	await editorGuide.scrollIntoViewIfNeeded();
	const preview = editorGuide.locator( '.wpigma-measured-preview' );
	await expect( preview ).toBeVisible();
	await expect( preview.locator( 'iframe' ) ).toBeAttached();
	const editor = preview.frameLocator( 'iframe' );
	for ( let level = 1; level <= 6; level++ ) {
		await expect( editor.locator( 'h' + level ) ).toHaveText( 'Heading ' + level );
	}
	await expect( editor.getByText( 'an example link', { exact: true } ) ).toBeVisible();
	await expect( editor.getByText( 'Primary action', { exact: true } ) ).toBeVisible();
	await expect( editor.getByText( 'Secondary action', { exact: true } ) ).toBeVisible();
	await page.screenshot( { path: testInfo.outputPath( 'style-guide.png' ) } );
} );
