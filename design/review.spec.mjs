import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const manifest = JSON.parse( readFileSync( new URL( './public/manifest.json', import.meta.url ), 'utf8' ) );
for ( const item of manifest ) {
	test( item.title, async ( { page }, info ) => {
		await page.setViewportSize( { width: item.width, height: item.height } );
		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		await page.goto( '/iframe.html?id=' + item.id + '&viewMode=story' );
		await expect( page.locator( '#storybook-root .wpigma-ui-scope' ) ).toBeVisible();
		// Storybook always mounts its error UI. Only a visible error is a failure.
		await expect( page.locator( '#error-message:visible, .sb-errordisplay:visible' ) ).toHaveCount( 0 );
		await expect( page.locator( '#storybook-root .wpigma-ui-scope' ) ).not.toBeEmpty();
		await page.evaluate( () => document.fonts.ready );
		expect( errors ).toEqual( [] );
		await page.screenshot( { path: info.outputPath( item.id + '.png' ), animations: 'disabled', fullPage: true } );
		const baseline = fileURLToPath( new URL( './baselines/' + info.project.name + '/' + item.id + '.png', import.meta.url ) );
		if ( existsSync( baseline ) || info.config.updateSnapshots === 'all' ) {
			await expect( page ).toHaveScreenshot( [ item.id + '.png' ], { animations: 'disabled', fullPage: true } );
		}
	} );
}
test( 'navigation and real token inspector', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--desktop&viewMode=story' );
	await page.getByRole( 'button', { name: 'Global styles', exact: true } ).click();
	await expect( page.locator( '.wpigma-inspector' ).getByRole( 'heading', { name: 'Global styles', exact: true } ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'Design tokens', exact: true } ).click();
	await expect( page.locator( '.wpigma-inspector' ).getByRole( 'heading', { name: 'Design tokens', exact: true } ) ).toBeVisible();
	await page.getByRole( 'button', { name: /Ink/ } ).first().click();
	await expect( page.getByText( 'Source layers' ) ).toBeVisible();
} );
test( 'mobile gallery exposes previews', async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( '/review/' );
	await expect( page.getByRole( 'heading', { name: 'Desktop workspace' } ) ).toBeVisible();
	await expect( page.getByRole( 'link', { name: 'Interactive preview' } ) ).toHaveCount( manifest.length );
	expect( await page.evaluate( () => document.documentElement.scrollWidth ) ).toBeLessThanOrEqual( 390 );
} );

test( 'desktop review keeps a desktop viewport on mobile', async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( '/review/view.html?id=patterns-workspace--desktop' );
	const frame = page.locator( '#stage iframe' );
	await expect( frame ).toBeVisible();
	await expect( page.frameLocator( '#stage iframe' ).locator( '.wpigma-ui-scope' ) ).toBeVisible();
	expect( await frame.evaluate( ( element ) => element.contentWindow.innerWidth ) ).toBe( 1440 );
	await page.getByRole( 'button', { name: '100%' } ).click();
	await expect( page.getByRole( 'button', { name: '100%' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( await page.locator( '#viewport' ).evaluate( ( element ) => element.scrollWidth ) ).toBeGreaterThan( 390 );
} );

test( 'every indexed story is covered by the review manifest', async ( { request } ) => {
	const response = await request.get( '/index.json' );
	expect( response.ok() ).toBeTruthy();
	const { entries } = await response.json();
	expect( manifest.map( ( item ) => item.id ).sort() ).toEqual( Object.values( entries ).filter( ( entry ) => entry.type === 'story' ).map( ( entry ) => entry.id ).sort() );
} );

test( 'shared frame header and canvas toolbar are interactive', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 620 } );
	await page.goto( '/iframe.html?id=patterns-workspace--canvas-tools&viewMode=story' );
	const frame = page.locator( '.wpigma-preview-card' ).first();
	await frame.getByRole( 'button', { name: 'Switch to front-end preview' } ).click();
	await expect( frame.getByRole( 'button', { name: 'Switch to editor preview' } ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'Zoom out' } ).click();
	await expect( page.locator( '.wpigma-zoom' ) ).toContainText( '90%' );
	await page.getByRole( 'button', { name: 'Focus', exact: true } ).click();
	await expect( page.locator( '.wpigma-preview-card' ) ).toHaveCount( 1 );
} );

test( 'design directions use identical fixtures with distinct chrome', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	const measures = [];
	for ( const direction of [ 'current', 'precision', 'refined', 'studio' ] ) {
		await page.goto( '/iframe.html?id=patterns-workspace--exploration-' + direction + '&viewMode=story' );
		await expect( page.locator( '[data-direction="' + direction + '"]' ) ).toBeVisible();
		await expect( page.locator( '.wpigma-preview-card' ) ).toHaveCount( 2 );
		await expect( page.locator( '.wpigma-inspector' ).getByRole( 'heading', { name: 'Global styles', exact: true } ) ).toBeVisible();
		await expect( page.locator( '.wpigma-zoom' ) ).toContainText( '80%' );
		measures.push( await page.locator( '.wpigma-app' ).evaluate( ( el ) => ( { canvas: getComputedStyle( el ).getPropertyValue( '--wpigma-canvas' ).trim(), height: getComputedStyle( el ).getPropertyValue( '--wpigma-control-height' ).trim(), text: el.querySelector( '.wpigma-story-page' ).textContent } ) ) );
		await page.getByRole( 'button', { name: 'Design tokens', exact: true } ).click();
		await expect( page.locator( '.wpigma-inspector' ).getByRole( 'heading', { name: 'Design tokens', exact: true } ) ).toBeVisible();
	}
	expect( new Set( measures.map( ( item ) => item.canvas ) ).size ).toBe( 4 );
	expect( measures[ 1 ].height ).toBe( '28px' );
	expect( measures[ 2 ].height ).toBe( '34px' );
	expect( new Set( measures.map( ( item ) => item.text ) ).size ).toBe( 1 );
} );

test( 'mobile direction switcher links to the same fixed viewport', async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( '/review/view.html?id=patterns-workspace--exploration-precision' );
	await expect( page.getByRole( 'navigation', { name: 'Compare design directions' } ).getByRole( 'link', { name: 'Precision' } ) ).toHaveAttribute( 'aria-current', 'page' );
	await page.getByRole( 'link', { name: 'Refined', exact: true } ).click();
	await expect( page.frameLocator( '#stage iframe' ).locator( '[data-direction="refined"]' ) ).toBeVisible();
	expect( await page.locator( '#stage iframe' ).evaluate( ( el ) => el.contentWindow.innerWidth ) ).toBe( 1440 );
} );
