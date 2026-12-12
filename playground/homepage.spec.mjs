import { test, expect } from '@playwright/test';

test( 'Playground default board compares native homepages and style guides', async ( { page }, testInfo ) => {
	const ref = process.env.PLAYGROUND_BUILD_REF;
	const candidate = process.env.PLAYGROUND_CANDIDATE_BUNDLE;
	let bundle;
	if ( candidate ) {
		// Serve the exact CI-built bundle to Playground without publishing an
		// unmerged branch or relying on a mutable public preview URL.
		bundle = 'https://pigment-candidate.invalid/playground.zip';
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
		bundle = `https://raw.githubusercontent.com/g-elwell/pigment/${ ref }/playground.zip`;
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
			if ( await frame.locator( '#pigment-root .pigment-preview-card' ).count().catch( () => 0 ) ) {
				admin = frame;
				return true;
			}
		}
		return false;
	}, { timeout: 180000, message: 'Pigment must open with a preview frame' } ).toBe( true );

	const cardNamed = ( name ) => admin.locator( '.pigment-preview-card' ).filter( {
		has: admin.locator( '.pigment-frame-name', { hasText: name } ),
	} );
	const card = cardNamed( /^Homepage – Desktop$/ );
	// The board opens in Focus; verify navigation before comparing all frames.
	const toolbar = admin.locator( '.pigment-floating-tools' );
	const navigation = toolbar.getByRole( 'group', { name: 'Frame navigation' } );
	await expect( toolbar.getByRole( 'button', { name: 'Focus', exact: true } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveText( [ 'Homepage – Desktop' ] );
	await expect( navigation ).toContainText( '1 / 5' );
	// Playground's outer dock can overlap the floating toolbar. Exercise real
	// keyboard activation instead of bypassing pointer hit-testing.
	await navigation.getByRole( 'button', { name: 'Next frame' } ).press( 'Enter' );
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveText( [ 'Homepage – Tablet' ] );
	await navigation.getByRole( 'button', { name: 'Previous frame' } ).press( 'Enter' );
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveText( [ 'Homepage – Desktop' ] );
	await toolbar.getByRole( 'button', { name: 'Canvas', exact: true } ).press( 'Enter' );
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveText( [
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
		templateParts: body.querySelectorAll( '[data-pigment-block="core/template-part"]' ).length,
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
	const preview = editorGuide.locator( '.pigment-measured-preview' );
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

	// The style catalogue must work without a frame or editor-mode selection.
	await toolbar.getByRole( 'button', { name: 'Focus', exact: true } ).press( 'Enter' );
	const focusedName = await admin.locator( '.pigment-frame-name' ).innerText();
	const catalogue = admin.locator( '.pigment-style-targets' );
	await catalogue.getByRole( 'button', { name: 'Elements', exact: true } ).click();
	await catalogue.getByRole( 'button', { name: 'heading', exact: true } ).click();
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveText( focusedName );
	await toolbar.getByRole( 'button', { name: 'Isolate', exact: true } ).press( 'Enter' );
	const isolate = admin.locator( '.pigment-isolate' );
	await expect( isolate.locator( '.pigment-specimen' ) ).toHaveCount( 6 );
	for ( let level = 1; level <= 6; level++ ) {
		const specimen = isolate.locator( '.pigment-specimen' ).nth( level - 1 );
		await expect( specimen.frameLocator( 'iframe' ).locator( 'h' + level ) ).toHaveText( 'Heading example' );
	}
	await isolate.getByRole( 'button', { name: 'H2', exact: true } ).click();
	await expect( admin.locator( '.pigment-inspector' ) ).toContainText( 'H2' );
	await catalogue.getByRole( 'button', { name: 'button', exact: true } ).click();
	await expect( isolate.getByRole( 'heading', { name: 'Button', exact: true } ) ).toBeVisible();
	await expect( isolate.getByRole( 'button', { name: 'hover', exact: true } ) ).toBeVisible();
	await page.screenshot( { path: testInfo.outputPath( 'isolate-button.png' ) } );
	await toolbar.getByRole( 'button', { name: 'Focus', exact: true } ).press( 'Enter' );
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveText( focusedName );
	await toolbar.getByRole( 'button', { name: 'Canvas', exact: true } ).press( 'Enter' );
	await expect( admin.locator( '.pigment-frame-name' ) ).toHaveCount( 5 );

	// The candidate must prove actual native persistence, not merely a fixture
	// changing its Live label. These writes occur only in the disposable site.
	const api = ( path, method = 'GET', data ) => admin.evaluate(
		async ( request ) => {
			try {
				return { ok: true, data: await window.wp.apiFetch( request ) };
			} catch ( error ) {
				return { ok: false, code: error.code, message: error.message };
			}
		},
		{ path: '/pigment/v1' + path, method, data }
	);
	const read = async () => {
		const result = await api( '/bootstrap' );
		expect( result.ok, result.message ).toBe( true );
		return result.data.live;
	};
	const initial = await read();
	expect( initial.status ).toBe( 'live' );
	const candidateDoc = JSON.parse( initial.document );
	candidateDoc.styles.color = { ...candidateDoc.styles.color, text: '#123456' };
	const created = await api( '/designs', 'POST', {
		name: 'Lifecycle candidate',
		document: JSON.stringify( candidateDoc ),
		status: 'draft',
	} );
	expect( created.ok, created.message ).toBe( true );
	const draft = created.data;
	expect( draft.status ).toBe( 'draft' );
	expect( draft.id ).not.toBe( initial.id );
	expect( await read() ).toEqual( initial );

	// A stale draft write must never turn into a live edit.
	const wrongTarget = await api( '/designs/' + initial.id, 'POST', {
		...initial, status: 'draft',
	} );
	expect( wrongTarget.ok ).toBe( false );
	const wrongLive = await api( '/designs/' + draft.id, 'POST', {
		...draft, status: 'live',
	} );
	expect( wrongLive.ok ).toBe( false );
	const stale = await api( '/designs/' + draft.id + '/publish', 'POST', {
		revision: draft.revision,
		liveRevision: 'stale',
	} );
	expect( stale.ok ).toBe( false );
	expect( await read() ).toEqual( initial );

	const promotion = await api( '/designs/' + draft.id + '/publish', 'POST', {
		revision: draft.revision,
		liveRevision: initial.revision,
	} );
	expect( promotion.ok, promotion.message ).toBe( true );
	expect( promotion.data.live.id ).toBe( draft.id );
	expect( promotion.data.live.status ).toBe( 'live' );
	expect( promotion.data.designs.find( ( item ) => item.id === initial.id )?.status ).toBe( 'draft' );
	expect( promotion.data.designs.some( ( item ) => item.id === draft.id ) ).toBe( false );
	const current = await read();
	expect( current.id ).toBe( draft.id );
	expect( JSON.parse( current.document ) ).toEqual( JSON.parse( draft.document ) );

	// Saving the live record uses its actual ID, including after promotion.
	const edit = JSON.parse( current.document );
	edit.styles.color.text = '#654321';
	const saved = await api( '/designs/' + current.id, 'POST', {
		...current, document: JSON.stringify( edit ), status: 'live',
	} );
	expect( saved.ok, saved.message ).toBe( true );
	expect( saved.data.id ).toBe( current.id );
	expect( JSON.parse( ( await read() ).document ).styles.color.text ).toBe( '#654321' );
	const former = promotion.data.designs.find( ( item ) => item.id === initial.id );
	const restore = await api( '/designs/' + former.id + '/publish', 'POST', {
		revision: former.revision,
		liveRevision: saved.data.revision,
	} );
	expect( restore.ok, restore.message ).toBe( true );
	expect( restore.data.live.id ).toBe( initial.id );
	expect( restore.data.designs.find( ( item ) => item.id === draft.id )?.status ).toBe( 'draft' );
	expect( JSON.parse( ( await read() ).document ) ).toEqual( JSON.parse( initial.document ) );

	// Reload and exercise the production switcher and confirmation without
	// committing another publication. Browser screenshots are review evidence.
	// Wait for the actual new document, not the pre-reload switcher.
	await Promise.all( [
		admin.waitForNavigation( { waitUntil: 'domcontentloaded' } ),
		admin.evaluate( () => window.location.reload() ),
	] );
	const switcher = admin.locator( '.pigment-design-switcher-toggle' );
	const breadcrumb = admin.locator( '.pigment-design-breadcrumb' );
	await expect( breadcrumb ).toContainText( 'Live' );
	await expect.poll( async () => {
		const result = await api( '/designs' );
		return result.ok && result.data.some( ( item ) => item.id === draft.id && item.name === 'Lifecycle candidate' && item.status === 'draft' );
	}, { message: 'Saved draft must survive reload', timeout: 20000 } ).toBe( true );
	await switcher.click();
	await expect( switcher ).toHaveAttribute( 'aria-expanded', 'true' );
	const choice = admin.getByRole( 'button', { name: 'Lifecycle candidate Draft', exact: true } );
	await expect( choice ).toBeVisible( { timeout: 20000 } );
	await choice.click();
	await expect( breadcrumb ).toContainText( 'Draft' );
	await admin.getByRole( 'button', { name: 'More actions' } ).click();
	await admin.getByRole( 'button', { name: 'Publish design…' } ).click();
	await expect( admin.getByRole( 'dialog' ) ).toContainText( 'Live → Draft' );
	await expect( admin.getByRole( 'dialog' ) ).toContainText( 'Draft → Live' );
	await page.screenshot( { path: testInfo.outputPath( 'publication-confirmation.png' ) } );
	await admin.getByRole( 'button', { name: 'Cancel', exact: true } ).click();
	await expect( breadcrumb ).toContainText( 'Draft' );
	expect( ( await read() ).id ).toBe( initial.id );
} );
