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
		await expect( page.locator( '#storybook-root .wpigma-ui-scope' ) ).not.toBeEmpty();
		await page.evaluate( () => document.fonts.ready );
		expect( errors ).toEqual( [] );
		await page.screenshot( { path: info.outputPath( item.id + '.png' ), animations: 'disabled', fullPage: true } );
		const baseline = fileURLToPath( new URL( './baselines/' + item.id + '.png', import.meta.url ) );
		if ( existsSync( baseline ) || info.config.updateSnapshots === 'all' ) {
			await expect( page ).toHaveScreenshot( [ item.id + '.png' ], { animations: 'disabled', fullPage: true } );
		}
	} );
}
test( 'navigation and real token inspector', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--desktop&viewMode=story' );
	await page.getByRole( 'button', { name: 'Global styles', exact: true } ).click();
	await expect( page.getByRole( 'heading', { name: 'Global styles' } ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'Design tokens', exact: true } ).click();
	await expect( page.getByRole( 'heading', { name: 'Design tokens' } ) ).toBeVisible();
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
	expect( await frame.evaluate( ( element ) => element.contentWindow.innerWidth ) ).toBe( 1440 );
	await page.getByRole( 'button', { name: '100%' } ).click();
	await expect( page.getByRole( 'button', { name: '100%' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( await page.locator( '#viewport' ).evaluate( ( element ) => element.scrollWidth ) ).toBeGreaterThan( 390 );
} );
