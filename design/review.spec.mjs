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
		await expect( page.locator( '#storybook-root .pigment-ui-scope' ) ).toBeVisible();
		// Storybook always mounts its error UI. Only a visible error is a failure.
		await expect( page.locator( '#error-message:visible, .sb-errordisplay:visible' ) ).toHaveCount( 0 );
		await expect( page.locator( '#storybook-root .pigment-ui-scope' ) ).not.toBeEmpty();
		await page.evaluate( () => document.fonts.ready );
		expect( errors ).toEqual( [] );
		await page.screenshot( { path: info.outputPath( item.id + '.png' ), animations: 'disabled', fullPage: true } );
		const baseline = fileURLToPath( new URL( './baselines/' + info.project.name + '/' + item.id + '.png', import.meta.url ) );
		if ( existsSync( baseline ) || info.config.updateSnapshots === 'all' ) {
			await expect( page ).toHaveScreenshot( [ item.id + '.png' ], { animations: 'disabled', fullPage: true } );
		}
	} );
}
test( 'navigation and real token inspector', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--desktop&viewMode=story' );
	await page.getByRole( 'button', { name: 'Global', exact: true } ).click();
	await expect( page.locator( '.pigment-inspector' ).getByRole( 'heading', { name: 'Global', exact: true } ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'Tokens', exact: true } ).click();
	await expect( page.locator( '.pigment-inspector' ).getByRole( 'heading', { name: 'Tokens', exact: true } ) ).toBeVisible();
	await page.locator( '.pigment-inspector' ).getByRole( 'button', { name: 'Colours', exact: true } ).click();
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
	await expect( page.frameLocator( '#stage iframe' ).locator( '.pigment-ui-scope' ) ).toBeVisible();
	expect( await frame.evaluate( ( element ) => element.contentWindow.innerWidth ) ).toBe( 1440 );
	await page.getByRole( 'button', { name: '100%' } ).click();
	await expect( page.getByRole( 'button', { name: '100%' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	expect( await page.locator( '#viewport' ).evaluate( ( element ) => element.scrollWidth ) ).toBeGreaterThan( 390 );
} );

test( 'every indexed story is covered by the review manifest', { tag: '@merge' }, async ( { request } ) => {
	const response = await request.get( '/index.json' );
	expect( response.ok() ).toBeTruthy();
	const { entries } = await response.json();
	expect( manifest.map( ( item ) => item.id ).sort() ).toEqual( Object.values( entries ).filter( ( entry ) => entry.type === 'story' ).map( ( entry ) => entry.id ).sort() );
} );

test( 'shared frame header and canvas toolbar are interactive', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 620 } );
	await page.goto( '/iframe.html?id=patterns-workspace--canvas-tools&viewMode=story' );
	const frame = page.locator( '.pigment-preview-card' ).first();
	await expect( page.getByRole( 'group', { name: 'Preview renderer' } ) ).toHaveCount( 0 );
	await frame.getByRole( 'button', { name: 'Edit frame' } ).click();
	const dialog = page.getByRole( 'dialog', { name: 'Edit frame' } );
	const renderer = dialog.getByRole( 'group', { name: 'Preview renderer' } );
	const editor = renderer.getByRole( 'button', { name: 'Editor', exact: true } );
	const frontend = renderer.getByRole( 'button', { name: 'Front end', exact: true } );
	await expect( editor ).toHaveAttribute( 'aria-pressed', 'true' );
	await frontend.click();
	await expect( frontend ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( editor ).toHaveAttribute( 'aria-pressed', 'false' );
	await page.keyboard.press( 'Escape' );
	await frame.getByRole( 'button', { name: 'Edit frame' } ).click();
	await expect( editor ).toHaveAttribute( 'aria-pressed', 'true' );
	await frontend.focus();
	await page.keyboard.press( 'Enter' );
	await dialog.getByRole( 'button', { name: 'Save changes' } ).click();
	await frame.getByRole( 'button', { name: 'Edit frame' } ).click();
	await expect( frontend ).toHaveAttribute( 'aria-pressed', 'true' );
	await page.keyboard.press( 'Escape' );
	await page.getByRole( 'button', { name: 'Next frame' } ).click();
	await page.locator( '.pigment-preview-card' ).first().getByRole( 'button', { name: 'Edit frame' } ).click();
	await expect( renderer ).toHaveCount( 0 );
	await page.keyboard.press( 'Escape' );
	await page.getByRole( 'button', { name: 'Canvas', exact: true } ).click();
	const zoom = page.locator( '.pigment-zoom span' );
	const initial = parseInt( await zoom.innerText(), 10 );
	await page.getByRole( 'button', { name: 'Zoom out' } ).click();
	await expect( zoom ).toHaveText( Math.max( 1, initial - 10 ) + '%' );
	await page.getByRole( 'button', { name: 'Focus', exact: true } ).click();
	await expect( page.locator( '.pigment-preview-card' ) ).toHaveCount( 1 );
} );


test( 'focus is initial on desktop and mobile and frames cycle in both directions', { tag: '@merge' }, async ( { page } ) => {
	for ( const [ width, height ] of [ [ 390, 844 ], [ 1000, 844 ], [ 852, 393 ] ] ) {
		await page.setViewportSize( { width, height } );
		await page.goto( '/iframe.html?id=patterns-workspace--canvas-tools&viewMode=story' );
		const stage = page.locator( '.pigment-stage' );
		const navigation = page.getByRole( 'group', { name: 'Frame navigation' } );
		await expect( stage ).toHaveClass( /is-focus/ );
		await expect( stage.locator( '.pigment-preview-card' ) ).toHaveCount( 1 );
		await expect( navigation ).toContainText( '1 / 2' );
		await expect.poll( async () => stage.evaluate( ( node ) => node.querySelector( '.pigment-preview-card' ).getBoundingClientRect().width <= node.clientWidth ) ).toBe( true );
		await navigation.getByRole( 'button', { name: 'Previous frame' } ).click();
		await expect( navigation ).toContainText( '2 / 2' );
		await expect( stage.locator( '.pigment-frame-name' ) ).toHaveText( 'Home · mobile' );
		await navigation.getByRole( 'button', { name: 'Next frame' } ).click();
		await expect( navigation ).toContainText( '1 / 2' );
		await page.getByRole( 'button', { name: 'Canvas', exact: true } ).click();
		await expect( navigation ).toHaveCount( 0 );
		await expect( stage.locator( '.pigment-preview-card' ) ).toHaveCount( 2 );
	}
} );

test( 'mobile layer selection leaves the Layers panel open', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( '/iframe.html?id=patterns-workspace--mobile&viewMode=story' );
	await page.locator( '.pigment-mobile-tabs' ).getByRole( 'button', { name: 'Layers', exact: true } ).click();
	const layers = page.locator( '.pigment-left' );
	await layers.getByRole( 'button', { name: 'Home · desktop', exact: true } ).click();
	await expect( layers ).toBeVisible();
	await expect( page.locator( '.pigment-inspector' ) ).toBeHidden();
	await layers.getByRole( 'button', { name: 'Expand frame: Home · desktop' } ).click();
	await layers.getByRole( 'button', { name: 'Hero', exact: true } ).click();
	await expect( layers ).toBeVisible();
	await expect( page.locator( '.pigment-inspector' ) ).toBeHidden();
	await page.locator( '.pigment-mobile-tabs' ).getByRole( 'button', { name: 'Inspect', exact: true } ).click();
	await expect( page.locator( '.pigment-inspector' ).getByRole( 'heading', { name: 'Hero', exact: true } ) ).toBeVisible();
} );


test( 'Pigment keeps chrome flat and canvas content isolated', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const left = page.locator( '.pigment-left' );
	const right = page.locator( '.pigment-inspector' );
	await expect( left ).toBeVisible();
	await expect( right ).toBeVisible();
	await expect( page.locator( '.pigment-brand strong' ) ).toHaveText( 'Pigment' );
	await expect( page.locator( 'svg.pigment-mark' ) ).toBeVisible();
	const measures = await page.locator( '.pigment-layout' ).evaluate( ( el ) => {
		const l = el.querySelector( '.pigment-left' );
		const r = el.querySelector( '.pigment-inspector' );
		const canvas = el.querySelector( '.pigment-canvas' );
		return { canvas: getComputedStyle( canvas ).backgroundColor, radius: getComputedStyle( l ).borderRadius, gutter: canvas.getBoundingClientRect().left - l.getBoundingClientRect().right, content: getComputedStyle( el.querySelector( '.pigment-story-page' ) ).backgroundColor, control: getComputedStyle( l ).getPropertyValue( '--pigment-control-height' ).trim(), right: r.getBoundingClientRect().width };
	} );
	expect( measures.canvas ).toBe( 'rgb(240, 241, 244)' );
	expect( measures.radius ).toBe( '0px' );
	expect( measures.gutter ).toBeCloseTo( 0, 0 );
	expect( measures.content ).toBe( 'rgb(250, 248, 241)' );
	expect( measures.control ).toBe( '32px' );
	const header = page.locator( '.pigment-header' );
	await expect( header.getByRole( 'group', { name: 'Sidebars' } ) ).toHaveCount( 0 );
	const more = header.getByRole( 'button', { name: 'More actions' } );
	await more.click();
	const toggles = page.getByRole( 'group', { name: 'Sidebars' } );
	const layers = toggles.getByRole( 'button', { name: 'Layers', exact: true } );
	const inspector = toggles.getByRole( 'button', { name: 'Inspector', exact: true } );
	await expect( page.locator( '.pigment-shell-tools' ) ).toHaveCount( 0 );
	await expect( layers ).toHaveAttribute( 'aria-pressed', 'true' );
	await layers.click();
	await expect( layers ).toHaveAttribute( 'aria-pressed', 'false' );
	await expect( left ).toBeHidden();
	await expect( right ).toBeVisible();
	await layers.click();
	await expect( left ).toBeVisible();
	await inspector.focus();
	await page.keyboard.press( 'Enter' );
	await expect( inspector ).toHaveAttribute( 'aria-pressed', 'false' );
	await expect( right ).toBeHidden();
	await page.keyboard.press( 'Enter' );
	await expect( inspector ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( right ).toBeVisible();
	await page.keyboard.press( 'Escape' );
	await page.getByRole( 'button', { name: 'Tokens', exact: true } ).click();
	await page.locator( '.pigment-inspector' ).getByRole( 'button', { name: 'Colours', exact: true } ).click();
	await page.getByRole( 'button', { name: /Ink/ } ).first().click();
	await expect( page.getByText( 'Source layers' ) ).toBeVisible();
} );


test( 'midnight navigation has independent colours and meaningful state indicators', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const nav = page.locator( '.pigment-left' );
	const selected = nav.getByRole( 'button', { name: 'Global', exact: true } );
	const tokens = nav.getByRole( 'button', { name: 'Tokens', exact: true } );
	await expect( nav ).toHaveCSS( 'background-color', 'rgb(13, 16, 38)' );
	await expect( selected ).toHaveCSS( 'background-color', 'rgb(52, 58, 83)' );
	await expect( selected ).toHaveCSS( 'color', 'rgb(255, 255, 255)' );
	await expect( selected ).toHaveCSS( 'border-left-width', '0px' );
	await tokens.hover();
	await expect( tokens ).toHaveCSS( 'background-color', 'rgb(37, 42, 64)' );
	await expect( tokens ).toHaveCSS( 'color', 'rgb(255, 255, 255)' );
	await tokens.focus();
	await expect( tokens ).toBeFocused();
	const designSystem = nav.getByRole( 'navigation', { name: 'Design system' } );
	await expect( designSystem.getByRole( 'heading' ) ).toHaveCount( 0 );
	await expect( designSystem.getByRole( 'button' ) ).toHaveCount( 2 );
	const frames = nav.getByRole( 'region', { name: 'Frames' } );
	await expect( frames.getByRole( 'heading', { name: 'Frames', exact: true } ) ).toBeVisible();
	const add = frames.getByRole( 'button', { name: 'Add frame', exact: true } );
	await expect( add ).toBeVisible();
	await expect( add ).toHaveText( '' );
	await expect( add.locator( 'svg' ) ).toBeVisible();
	const marker = nav.getByRole( 'img', { name: 'Active preview' } );
	await expect( marker ).toHaveCount( 0 );
	await expect( page.locator( '.pigment-header' ) ).toHaveCSS( 'background-color', 'rgb(255, 255, 255)' );
	await expect( page.locator( '.pigment-inspector' ) ).toHaveCSS( 'background-color', 'rgb(255, 255, 255)' );
	const stage = page.locator( '.pigment-stage' );
	await expect( stage ).toHaveCSS( 'background-image', /^url\(".*\/canvas-pattern(?:-[^/]+)?\.svg"\)$/ );
	await expect( stage ).toHaveCSS( 'background-repeat', 'repeat' );
	await expect( stage ).toHaveCSS( 'background-size', '240px 192px' );
	await expect( stage ).toHaveCSS( 'background-color', 'rgb(240, 241, 244)' );
	const pattern = await stage.evaluate( async ( element ) => {
		const url = getComputedStyle( element ).backgroundImage.slice( 5, -2 );
		const image = new Image();
		image.src = url;
		await image.decode();
		const response = await fetch( url );
		const svg = new DOMParser().parseFromString( await response.text(), 'image/svg+xml' );
		return {
			width: image.naturalWidth,
			height: image.naturalHeight,
			mark: svg.querySelector( 'defs path' )?.getAttribute( 'd' ),
			solid: svg.querySelectorAll( 'use[fill]:not([fill="none"])' ).length,
			outline: svg.querySelectorAll( 'use[fill="none"][stroke]' ).length,
		};
	} );
	const brandMark = await page.locator( 'svg.pigment-mark path' ).getAttribute( 'd' );
	expect( pattern ).toEqual( { width: 240, height: 192, mark: brandMark, solid: 15, outline: 15 } );
	await expect( page.locator( '.pigment-story-page' ).first() ).toHaveCSS( 'background-color', 'rgb(250, 248, 241)' );
	await nav.getByRole( 'button', { name: 'Home · mobile', exact: true } ).click();
	await expect( nav.locator( '.pigment-frame-layer' ).last().locator( '.pigment-layer-row' ) ).toHaveCSS( 'background-color', 'rgb(52, 58, 83)' );
	await tokens.click();
	await expect( tokens ).toHaveCSS( 'background-color', 'rgb(52, 58, 83)' );
	await expect( nav.locator( '.pigment-layer-row.is-active, .pigment-layer-row.contains-selection' ) ).toHaveCount( 0 );
} );

test( 'Pigment mobile sheets preserve canvas and touch targets', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( '/iframe.html?id=patterns-workspace--mobile&viewMode=story' );
	await expect( page.locator( '.pigment-sidebar-toggles' ) ).toBeHidden();
	await page.locator( '.pigment-mobile-tabs' ).getByRole( 'button', { name: 'Layers', exact: true } ).click();
	const row = page.getByRole( 'button', { name: 'Global', exact: true } );
	await expect( row ).toBeVisible();
	expect( ( await row.boundingBox() ).height ).toBeGreaterThanOrEqual( 44 );
	await row.click();
	const inspector = page.locator( '.pigment-inspector' );
	await expect( inspector.getByRole( 'heading', { name: 'Global', exact: true } ) ).toBeVisible();
	const canvas = page.locator( '.pigment-canvas' );
	await expect( canvas ).toBeVisible();
	const initial = await inspector.boundingBox();
	await inspector.getByRole( 'button', { name: 'Resize panel' } ).click();
	await expect.poll( async () => ( await inspector.boundingBox() ).height ).toBeGreaterThan( initial.height );
	await inspector.getByRole( 'button', { name: 'Done', exact: true } ).click();
	await expect( inspector ).toBeHidden();
	await expect( canvas ).toBeVisible();
	await expect( page.locator( '.pigment-mobile-tabs' ).getByRole( 'button', { name: 'Canvas', exact: true } ) ).toBeFocused();
} );

test( 'native dialog retains focus and can be dismissed', { tag: '@merge' }, async ( { page } ) => {
	await page.goto( '/iframe.html?id=foundations-interface-tokens--overlays&viewMode=story' );
	const trigger = page.getByRole( 'button', { name: 'Review publication' } );
	await trigger.click();
	await expect( page.getByRole( 'dialog' ) ).toBeVisible();
	await expect( page.getByRole( 'button', { name: 'Publish live' } ) ).toBeDisabled();
	await page.keyboard.press( 'Escape' );
	await expect( page.getByRole( 'dialog' ) ).toBeHidden();
	await expect( trigger ).toBeFocused();
} );

test( 'shared layer disclosure preserves selection and nested block opens inspector', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const nav = page.locator( '.pigment-left' );
	const frame = nav.locator( '.pigment-frame-layer' ).first();
	await expect( frame.getByRole( 'button', { name: 'Expand frame: Home · desktop' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	await expect( frame.getByRole( 'button', { name: 'Heading', exact: true } ) ).toHaveCount( 0 );
	await expect( nav.getByRole( 'button', { name: 'Global', exact: true } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	await frame.getByRole( 'button', { name: 'Expand frame: Home · desktop' } ).click();
	await expect( frame.getByRole( 'button', { name: 'Heading', exact: true } ) ).toHaveCount( 0 );
	await frame.locator( '.pigment-layer-tree li' ).filter( { has: page.getByRole( 'button', { name: 'Hero', exact: true } ) } ).getByRole( 'button', { name: 'Expand block: Hero' } ).click();
	const heading = frame.getByRole( 'button', { name: 'Heading', exact: true } );
	await heading.click();
	await expect( heading ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( page.locator( '.pigment-inspector' ).getByRole( 'heading', { name: 'Heading', exact: true } ) ).toBeVisible();
} );
test( 'frame selection and disclosure are independent and accessible', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const nav = page.locator( '.pigment-left' );
	const frame = nav.locator( '.pigment-frame-layer' ).first();
	const row = frame.locator( '.pigment-layer-row' ).first();
	const select = frame.getByRole( 'button', { name: 'Home · desktop', exact: true } );
	const disclosure = frame.getByRole( 'button', { name: /^(Expand|Collapse) frame: Home · desktop$/ } );
	const childList = frame.locator( 'ul.pigment-layer-tree' ).first();
	await expect( disclosure ).toHaveAttribute( 'aria-controls', await childList.getAttribute( 'id' ) );
	await expect( childList ).toBeHidden();
	await expect( nav.locator( '.pigment-frame-list > li' ) ).toHaveCount( 2 );
	await select.click();
	await expect( select ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( row ).toHaveCSS( 'background-color', 'rgb(52, 58, 83)' );
	await expect( disclosure ).toHaveAttribute( 'aria-expanded', 'false' );
	await expect( page.locator( '.pigment-preview-card' ).first() ).toHaveClass( /is-selected/ );
	await nav.getByRole( 'button', { name: 'Global', exact: true } ).click();
	await page.locator( '.pigment-preview-card' ).first().locator( '.pigment-frame-name' ).click();
	await expect( select ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( row ).toHaveCSS( 'background-color', 'rgb(52, 58, 83)' );
	await expect( disclosure ).toHaveAttribute( 'aria-expanded', 'false' );
	await disclosure.focus();
	await page.keyboard.press( 'Enter' );
	await expect( disclosure ).toHaveAttribute( 'aria-expanded', 'true' );
	await expect( childList ).toBeVisible();
	await expect( select ).toHaveAttribute( 'aria-pressed', 'true' );
	await page.keyboard.press( 'Space' );
	await expect( childList ).toBeHidden();
	await page.locator( '.pigment-story-page h2' ).first().click();
	await expect( disclosure ).toHaveAttribute( 'aria-expanded', 'false' );
	await expect( select ).toHaveAttribute( 'aria-pressed', 'false' );
	await expect( select ).toHaveAccessibleDescription( 'Contains the selected element' );
	await expect( row ).toHaveCSS( 'background-color', 'rgb(52, 58, 83)' );
	await disclosure.click();
	await frame.getByRole( 'button', { name: 'Expand block: Hero' } ).click();
	await expect( frame.getByRole( 'button', { name: 'Heading', exact: true } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	const leaf = nav.locator( '.pigment-frame-layer' ).last();
	await expect( leaf.locator( '[aria-expanded]' ) ).toHaveCount( 0 );
	await expect( leaf.getByRole( 'button', { name: 'Home · mobile', exact: true } ) ).toBeVisible();
	await expect( nav.getByRole( 'img', { name: 'Active preview' } ) ).toHaveCount( 0 );
} );

test( 'global tabs and inspector disclosures retain session state', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const inspector = page.locator( '.pigment-inspector' );
	const nav = page.locator( '.pigment-design-system' );
	const styles = inspector.getByRole( 'button', { name: 'Styles', exact: true } );
	const settings = inspector.getByRole( 'button', { name: 'Settings', exact: true } );
	const typography = inspector.getByRole( 'button', { name: 'Typography', exact: true } );
	await expect( styles ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'false' );
	await typography.click();
	await settings.click();
	await expect( nav.getByRole( 'button', { name: 'Global', exact: true } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( settings ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'false' );
	await styles.click();
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'true' );
	await nav.getByRole( 'button', { name: 'Tokens', exact: true } ).click();
	await expect( inspector.getByRole( 'button', { name: 'Colours', exact: true } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	await nav.getByRole( 'button', { name: 'Global', exact: true } ).click();
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'true' );
	await page.locator( '.pigment-story-page h2' ).first().click();
	await expect( page.locator( '.pigment-left' ).getByRole( 'button', { name: 'Heading', exact: true } ) ).toHaveCount( 0 );
	await expect( page.getByRole( 'button', { name: 'Expand frame: Home · desktop' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	await expect( styles ).toHaveAttribute( 'aria-pressed', 'true' );
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'true' );
	await settings.click();
	await expect( settings ).toHaveAttribute( 'aria-pressed', 'true' );
} );

test( 'property source distinguishes unset, inherited and override and can reset', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const inspector = page.locator( '.pigment-inspector' );
	await inspector.getByRole( 'button', { name: 'Typography', exact: true } ).click();
	const size = inspector.locator( '.pigment-field' ).filter( { has: page.getByText( 'Font Size', { exact: true } ) } ).first();
	await expect( size.locator( '.pigment-property-source' ) ).toHaveText( 'Inherited' );
	await size.getByRole( 'button', { name: 'Custom value…' } ).click();
	await size.getByRole( 'spinbutton' ).fill( '24' );
	await size.getByRole( 'button', { name: 'Apply value' } ).click();
	await expect( size.locator( '.pigment-property-source' ) ).toHaveText( 'Override' );
	await size.getByRole( 'button', { name: 'Reset: Font Size' } ).click();
	await expect( size.locator( '.pigment-property-source' ) ).toHaveText( 'Inherited' );
	await size.getByRole( 'button', { name: 'Custom value…' } ).click();
	await expect( size.getByRole( 'spinbutton' ) ).toHaveValue( '16' );
	await expect( inspector.locator( '.pigment-property-source.is-unset' ).first() ).toBeVisible();
} );

test( 'Pigment button colours remain legible at rest, hover and keyboard focus', async ( { page } ) => {
	await page.goto( '/iframe.html?id=foundations-interface-tokens--controls&viewMode=story' );
	const button = ( name ) => page.getByRole( 'button', { name, exact: true } );
	const assertColours = async ( locator, foreground, background ) => {
		await expect( locator ).toHaveCSS( 'color', foreground );
		await expect( locator ).toHaveCSS( 'background-color', background );
	};
	const primary = button( 'Publish' );
	const secondary = button( 'Save draft' );
	const selected = button( 'Selected row' );
	await assertColours( primary, 'rgb(255, 255, 255)', 'rgb(48, 48, 232)' );
	await primary.hover();
	await assertColours( primary, 'rgb(255, 255, 255)', 'rgb(37, 37, 201)' );
	await page.mouse.move( 0, 0 );
	await primary.focus();
	await assertColours( primary, 'rgb(255, 255, 255)', 'rgb(48, 48, 232)' );
	await secondary.hover();
	await assertColours( secondary, 'rgb(16, 16, 20)', 'rgb(238, 239, 242)' );
	await selected.hover();
	await assertColours( selected, 'rgb(37, 37, 189)', 'rgb(220, 220, 255)' );
	await selected.click();
	await expect( selected ).toHaveAttribute( 'aria-pressed', 'false' );
	await assertColours( selected, 'rgb(16, 16, 20)', 'rgb(238, 239, 242)' );
	await expect( button( 'Disabled' ) ).toBeDisabled();
} );

test( 'colour field preserves references and separates custom edits from token definitions', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1100, height: 1100 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--colour-fields&viewMode=story' );
	const trigger = page.getByRole( 'button', { name: 'Text colour', exact: true } );
	await expect( trigger ).toContainText( 'Linked token' );
	await trigger.click();
	const chooser = page.getByRole( 'dialog', { name: 'Text colour' } );
	await chooser.getByRole( 'searchbox', { name: 'Search colour tokens' } ).fill( 'moss' );
	await expect( chooser.locator( '.pigment-colour-option' ) ).toHaveCount( 2 );
	await chooser.getByRole( 'button', { name: /Moss alternative/ } ).click();
	await expect( page.getByTestId( 'text-value' ) ).toHaveText( 'var:preset|color|moss-alt' );
	await expect( trigger ).toContainText( 'Moss alternative' );
	await trigger.click();
	await chooser.getByRole( 'button', { name: 'Custom', exact: true } ).click();
	await expect( chooser.getByRole( 'textbox', { name: 'CSS colour', exact: true } ) ).toHaveValue( '#44644a' );
	await chooser.getByRole( 'textbox', { name: 'CSS colour', exact: true } ).fill( '#aabbcc80' );
	await expect( page.getByTestId( 'text-value' ) ).toHaveText( 'var:preset|color|moss-alt' );
	await chooser.getByRole( 'button', { name: 'Apply colour' } ).click();
	await expect( page.getByTestId( 'text-value' ) ).toHaveText( '#aabbcc80' );
	await expect( trigger ).toContainText( 'Custom colour' );
	await expect( page.getByRole( 'button', { name: 'Missing colour' } ) ).toContainText( 'Missing token' );
	const literal = page.locator( '.pigment-colour-inline' );
	await expect( literal.getByRole( 'button', { name: 'Tokens', exact: true } ) ).toHaveCount( 0 );
	await literal.getByRole( 'textbox', { name: 'CSS colour', exact: true } ).fill( 'var(--wp--preset--color--ink)' );
	await expect( literal.getByRole( 'button', { name: 'Apply colour' } ) ).toBeDisabled();
} );

test( 'mobile colour field uses a dialog and selects a token', async ( { page } ) => {
	await page.setViewportSize( { width: 390, height: 844 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--colour-fields&viewMode=story' );
	await page.getByRole( 'button', { name: 'Border colour', exact: true } ).click();
	const dialog = page.getByRole( 'dialog', { name: 'Border colour' } );
	await expect( dialog ).toBeVisible();
	await dialog.getByRole( 'button', { name: /Paper/ } ).click();
	await expect( page.getByTestId( 'border-value' ) ).toHaveText( 'var:preset|color|paper' );
	await expect( dialog ).toBeHidden();
} );

test( 'global styles inspector uses the shared colour picker and native reset', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const inspector = page.locator( '.pigment-inspector' );
	await inspector.getByRole( 'button', { name: 'Color', exact: true } ).click();
	const field = inspector.locator( '.pigment-field' ).filter( { has: page.getByRole( 'button', { name: 'Text', exact: true } ) } );
	await field.getByRole( 'button', { name: 'Text', exact: true } ).click();
	const dialog = page.getByRole( 'dialog', { name: 'Text' } );
	await dialog.getByRole( 'button', { name: 'Tokens', exact: true } ).click();
	await dialog.getByRole( 'button', { name: /Moss/ } ).click();
	await expect( field.locator( '.pigment-property-source' ) ).toHaveText( 'Override' );
	await expect( field.getByRole( 'button', { name: 'Text', exact: true } ) ).toContainText( 'Moss' );
	await field.getByRole( 'button', { name: 'Reset: Text', exact: true } ).click();
	await expect( field.locator( '.pigment-property-source' ) ).toHaveText( 'Inherited' );
} );

test( 'shared fields select native presets and edit corners and dimensions deliberately', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 1200 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--value-fields&viewMode=story' );
	const radius = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Border radius', exact: true } ) } );
	await radius.getByRole( 'combobox', { name: 'Radius', exact: true } ).selectOption( 'var:preset|border-radius|rounded' );
	await expect( page.getByTestId( 'radius-value' ) ).toHaveText( '"var:preset|border-radius|rounded"' );
	await radius.getByRole( 'button', { name: 'Custom value…' } ).click();
	await expect( radius.getByRole( 'spinbutton', { name: 'Radius', exact: true } ) ).toHaveValue( '24' );
	await radius.getByRole( 'spinbutton', { name: 'Radius', exact: true } ).fill( '12' );
	await radius.getByRole( 'button', { name: 'Apply value' } ).click();
	await expect( page.getByTestId( 'radius-value' ) ).toHaveText( '"12px"' );
	await radius.getByRole( 'button', { name: 'Corners' } ).click();
	await radius.getByRole( 'combobox', { name: 'Top left' } ).selectOption( 'var:preset|border-radius|soft' );
	await expect( page.getByTestId( 'radius-value' ) ).toHaveText( '{"topLeft":"var:preset|border-radius|soft","topRight":"12px","bottomRight":"12px","bottomLeft":"12px"}' );
	await page.getByRole( 'radio', { name: 'Heading', exact: true } ).click();
	await expect( page.getByTestId( 'size-value' ) ).toHaveText( 'var:preset|font-size|heading' );
} );

test( 'preset controls appear only when actual tokens exist', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 1200 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--value-fields&viewMode=story' );
	const withTokens = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Border radius', exact: true } ) } );
	const select = withTokens.getByRole( 'combobox', { name: 'Radius', exact: true } );
	await expect( select.locator( 'option' ) ).toHaveCount( 4 );
	await expect( select.locator( 'option[value="4px"]' ) ).toHaveCount( 0 );
	const without = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Radius without tokens' } ) } );
	await without.getByRole( 'button', { name: 'Advanced box values' } ).click();
	await expect( without.getByRole( 'combobox', { name: 'Plain radius', exact: true } ) ).toHaveCount( 0 );
	await expect( without.getByRole( 'button', { name: 'Custom value…' } ) ).toHaveCount( 0 );
	await expect( without.getByRole( 'slider', { name: 'Corner radius (px)' } ) ).toBeVisible();
	await without.getByRole( 'spinbutton', { name: 'Plain radius' } ).fill( '18' );
	await without.getByRole( 'button', { name: 'Apply value' } ).click();
	await expect( page.getByTestId( 'plain-radius-value' ) ).toHaveText( '"18px"' );
	await page.getByRole( 'button', { name: 'Plain colour', exact: true } ).click();
	const colour = page.getByRole( 'dialog', { name: 'Plain colour' } );
	await expect( colour.getByRole( 'button', { name: 'Tokens', exact: true } ) ).toHaveCount( 0 );
	await expect( colour.getByRole( 'textbox', { name: 'CSS colour', exact: true } ) ).toBeVisible();
	await page.keyboard.press( 'Escape' );
	await expect( page.getByRole( 'combobox', { name: 'Alignment', exact: true } ) ).toBeVisible();
} );

test( 'numeric fields, visual choices and media selection preserve explicit application', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 1200 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--value-fields&viewMode=story' );
	const plain = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Radius without tokens' } ) } );
	await plain.getByRole( 'button', { name: 'Advanced box values' } ).click();
	await plain.getByRole( 'button', { name: 'Enter CSS expression…' } ).click();
	await plain.getByRole( 'textbox', { name: 'Plain radius' } ).fill( 'clamp(4px, 2vw, 24px)' );
	await expect( page.getByTestId( 'plain-radius-value' ) ).toHaveText( '"12px"' );
	await plain.getByRole( 'button', { name: 'Apply value' } ).click();
	await expect( page.getByTestId( 'plain-radius-value' ) ).toHaveText( '"clamp(4px, 2vw, 24px)"' );
	await page.getByRole( 'group', { name: 'Alignment', exact: true } ).getByRole( 'button', { name: 'Right', exact: true } ).click();
	await expect( page.getByTestId( 'align-value' ) ).toHaveText( 'right' );
	await page.getByRole( 'grid', { name: 'Position', exact: true } ).getByRole( 'gridcell', { name: 'bottom right', exact: true } ).click();
	await expect( page.getByTestId( 'position-value' ) ).toHaveText( 'right bottom' );
	await page.getByRole( 'button', { name: 'Choose from media library' } ).click();
	await expect( page.getByTestId( 'image-value' ) ).toHaveText( '/initial.jpg' );
	await page.getByRole( 'button', { name: 'Apply image' } ).click();
	await expect( page.getByTestId( 'image-value' ) ).toHaveText( '/selected.jpg' );
} );

test( 'shadow layers retain commas inside CSS functions and apply together', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 1200 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--value-fields&viewMode=story' );
	const shadow = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Shadow', exact: true } ) } );
	await shadow.getByRole( 'button', { name: 'Custom value…' } ).click();
	await shadow.getByRole( 'textbox', { name: 'Shadow', exact: true } ).fill( '0 2px 4px rgba(0, 0, 0, 0.2)' );
	await shadow.getByRole( 'button', { name: 'Edit shadow layers…' } ).click();
	await expect( shadow.getByRole( 'textbox', { name: 'Shadow layer 1' } ) ).toHaveValue( '0 2px 4px rgba(0, 0, 0, 0.2)' );
	await shadow.getByRole( 'button', { name: 'Add shadow layer' } ).click();
	await expect( page.getByTestId( 'shadow-value' ) ).toHaveText( 'none' );
	await shadow.getByRole( 'button', { name: 'Apply value' } ).click();
	await expect( page.getByTestId( 'shadow-value' ) ).toHaveText( '0 2px 4px rgba(0, 0, 0, 0.2), 0 4px 12px #0003' );
} );

test( 'reopening a simple shadow preserves its existing dimensions and colour', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 1200 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--value-fields&viewMode=story' );
	const shadow = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Shadow', exact: true } ) } );
	await shadow.getByRole( 'button', { name: 'Custom value…' } ).click();
	await shadow.getByRole( 'textbox', { name: 'Shadow', exact: true } ).fill( '3px 7px 20px #123456' );
	await shadow.getByRole( 'button', { name: 'Edit shadow layers…' } ).click();
	await shadow.getByRole( 'button', { name: 'Visual editor' } ).click();
	await expect( shadow.getByRole( 'slider', { name: 'Horizontal offset' } ) ).toHaveValue( '3' );
	await expect( shadow.getByRole( 'slider', { name: 'Vertical offset' } ) ).toHaveValue( '7' );
	await expect( shadow.getByRole( 'slider', { name: 'Blur' } ) ).toHaveValue( '20' );
	await expect( page.getByTestId( 'shadow-value' ) ).toHaveText( 'none' );
} );

test( 'native spacing and radius controls stage changes before application', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 1200 } );
	await page.goto( '/iframe.html?id=foundations-interface-tokens--native-suite&viewMode=story' );
	const radius = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Native radius' } ) } );
	await expect( radius.locator( '.components-border-radius-control' ) ).toBeVisible();
	const slider = radius.getByRole( 'slider', { name: 'Border radius' } );
	await slider.focus();
	await page.keyboard.press( 'ArrowRight' );
	await expect( page.getByTestId( 'native-radius' ) ).toHaveText( '"12px"' );
	await radius.getByRole( 'button', { name: 'Apply value' } ).click();
	await expect( page.getByTestId( 'native-radius' ) ).not.toHaveText( '"12px"' );
	const spacing = page.locator( 'section' ).filter( { has: page.getByRole( 'heading', { name: 'Native spacing' } ) } );
	await expect( spacing.getByRole( 'group', { name: 'Padding' } ) ).toBeVisible();
	await expect( spacing.getByRole( 'button', { name: 'Apply value' } ) ).toBeDisabled();
	const content = page.getByRole( 'combobox', { name: 'Content' } );
	await content.fill( 'Contact' );
	await page.getByRole( 'option', { name: 'Contact us' } ).click();
	await expect( page.getByTestId( 'native-content' ) ).toHaveText( '2' );
} );

test( 'property search opens matching groups without writing values', async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--studio-properties&viewMode=story' );
	const inspector = page.locator( '.pigment-inspector' );
	const search = inspector.getByRole( 'searchbox', { name: 'Search properties' } );
	await search.fill( 'radius' );
	await expect( inspector.getByText( 'Radius', { exact: true } ).first() ).toBeVisible();
	await expect( inspector.getByText( 'Font Size', { exact: true } ) ).toHaveCount( 0 );
	await search.fill( 'no-such-property' );
	await expect( inspector.getByText( 'No matching properties.' ) ).toBeVisible();
	await search.fill( '' );
	const typography = inspector.getByRole( 'button', { name: 'Typography', exact: true } );
	const border = inspector.getByRole( 'button', { name: 'Border', exact: true } );
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'false' );
	await expect( border ).toHaveAttribute( 'aria-expanded', 'false' );
	await typography.click();
	await expect( inspector.getByText( 'Font Size', { exact: true } ).first() ).toBeVisible();
	await search.fill( 'radius' );
	await expect( inspector.getByText( 'Radius', { exact: true } ).first() ).toBeVisible();
	await search.fill( '' );
	await expect( typography ).toHaveAttribute( 'aria-expanded', 'true' );
	await expect( border ).toHaveAttribute( 'aria-expanded', 'false' );
	await expect( inspector.getByText( 'Font Size', { exact: true } ).first() ).toBeVisible();
} );

test( 'catalogue groups and filters stories without losing legacy routes', async ( { page } ) => {
	await page.goto( '/review/' );
	for ( const name of [ 'Foundations', 'Primitives', 'Property fields', 'Compositions', 'Workspace' ] ) {
		await expect( page.getByRole( 'heading', { name, exact: true } ) ).toBeVisible();
	}
	await page.getByRole( 'searchbox', { name: 'Find a component' } ).fill( 'native border' );
	await expect( page.getByRole( 'heading', { name: 'Borders · Native Border' } ) ).toBeVisible();
	await expect( page.getByRole( 'heading', { name: 'Desktop workspace' } ) ).toBeHidden();
	await page.getByRole( 'searchbox', { name: 'Find a component' } ).fill( 'not-a-component' );
	await expect( page.getByText( 'No matching stories.' ) ).toBeVisible();
} );

test( 'actual frame dialog selects synthetic content and applies the viewport', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 840, height: 900 } );
	await page.goto( '/iframe.html?id=compositions-inspector-and-frames--frame-dialog&viewMode=story' );
	const dialog = page.getByRole( 'dialog', { name: 'Add frame' } );
	await expect( dialog ).toBeVisible();
	await dialog.getByRole( 'combobox', { name: 'Content' } ).fill( 'Field notes' );
	await dialog.getByRole( 'option', { name: 'Field notes' } ).click();
	await dialog.getByRole( 'button', { name: 'Front end', exact: true } ).click();
	await dialog.getByRole( 'button', { name: 'Mobile', exact: true } ).click();
	await dialog.getByRole( 'button', { name: 'Add frame', exact: true } ).click();
	await expect( dialog ).toBeHidden();
	await expect( page.getByTestId( 'frame-fixture-value' ) ).toContainText( '"record": "post:2"' );
	await expect( page.getByTestId( 'frame-fixture-value' ) ).toContainText( '"width": 390' );
	await expect( page.getByTestId( 'frame-fixture-value' ) ).toContainText( '"renderer": "frontend"' );
} );


test( 'design switcher separates selected and live designs and confirms promotion', { tag: '@merge' }, async ( { page }, testInfo ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--desktop&viewMode=story' );
	const switcher = page.locator( '.pigment-design-switcher-toggle' );
	const breadcrumb = page.locator( '.pigment-design-breadcrumb' );
	const more = page.getByRole( 'button', { name: 'More actions' } );
	await expect( switcher ).toHaveText( 'Editorial refresh' );
	await expect( breadcrumb ).toContainText( 'Draft' );
	await expect( breadcrumb.locator( '.pigment-design-theme' ) ).toHaveText( 'Twenty Twenty-Five' );
	await breadcrumb.locator( '.pigment-design-theme' ).click();
	await expect( switcher ).toHaveAttribute( 'aria-expanded', 'false' );
	await switcher.click();
	const menu = page.locator( '.pigment-design-menu' );
	await expect( menu.getByRole( 'textbox', { name: 'Design name' } ) ).toHaveValue( 'Editorial refresh' );
	await expect( menu.getByRole( 'button', { name: 'New design', exact: true } ) ).toBeEnabled();
	await expect( menu.getByRole( 'button', { name: 'Duplicate design' } ) ).toHaveCount( 0 );
	const menuBox = await menu.boundingBox();
	const toggleBox = await switcher.boundingBox();
	expect( Math.abs( menuBox.x - toggleBox.x ) ).toBeLessThan( 12 );
	await page.screenshot( { path: testInfo.outputPath( 'header-design-switcher.png' ) } );
	await page.getByRole( 'button', { name: 'Editorial design Live' } ).click();
	await expect( breadcrumb ).toContainText( 'Live' );
	await more.click();
	await expect( page.getByRole( 'button', { name: 'Publish design…' } ) ).toHaveCount( 0 );
	await page.keyboard.press( 'Escape' );
	await switcher.click();
	await page.getByRole( 'button', { name: 'Editorial refresh Draft' } ).click();
	await more.click();
	await page.getByRole( 'button', { name: 'Publish design…' } ).click();
	await expect( page.getByRole( 'dialog' ) ).toContainText( 'Live → Draft' );
	await page.getByRole( 'button', { name: 'Cancel', exact: true } ).click();
	await expect( breadcrumb ).toContainText( 'Draft' );
	await more.click();
	await page.getByRole( 'button', { name: 'Publish design…' } ).click();
	await page.getByRole( 'button', { name: 'Publish design', exact: true } ).click();
	await expect( breadcrumb ).toContainText( 'Live' );
	await switcher.click();
	await expect( page.getByRole( 'button', { name: 'Editorial design Draft' } ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'New design', exact: true } ).click();
	await expect( switcher ).toHaveText( 'Untitled design' );
	await switcher.click();
	await menu.getByRole( 'textbox', { name: 'Design name' } ).fill( 'New direction' );
	await expect( switcher ).toHaveText( 'New direction' );
	await page.keyboard.press( 'Escape' );
	await more.click();
	await page.getByRole( 'button', { name: 'Duplicate design' } ).click();
	await expect( switcher ).toHaveText( 'New direction copy' );
} );

test( 'design header does not wrap at mobile widths', async ( { page } ) => {
	await page.setViewportSize( { width: 320, height: 800 } );
	await page.goto( '/iframe.html?id=patterns-workspace--mobile&viewMode=story' );
	const header = page.locator( '.pigment-design-header' );
	await expect( header ).toHaveCSS( 'flex-wrap', 'nowrap' );
	expect( ( await header.boundingBox() ).height ).toBeLessThan( 80 );
	expect( await header.evaluate( ( element ) => element.scrollWidth ) ).toBeLessThanOrEqual( 320 );
	expect( ( await header.getByRole( 'button', { name: 'Save', exact: true } ).boundingBox() ).height ).toBeGreaterThanOrEqual( 44 );
	await header.getByRole( 'button', { name: 'More actions' } ).click();
	await expect( page.getByRole( 'button', { name: 'Preview site', exact: true } ).last() ).toBeVisible();
	await expect( page.locator( '.pigment-sidebar-toggles' ) ).toBeHidden();
} );


test( 'Pigment loads local Inter and uses one consistent application icon family', async ( { page } ) => {
	await page.setViewportSize( { width: 1000, height: 900 } );
	await page.goto( '/iframe.html?id=foundations-interface--icons&viewMode=story' );
	await expect( page.locator( '.pigment-chrome-icon' ) ).toHaveCount( 22 );
	const icons = await page.locator( '.pigment-chrome-icon' ).evaluateAll( ( nodes ) => nodes.map( ( node ) => ( { width: getComputedStyle( node ).width, height: getComputedStyle( node ).height, stroke: parseFloat( getComputedStyle( node ).strokeWidth ), hidden: node.getAttribute( 'aria-hidden' ), lucide: node.classList.contains( 'lucide' ) } ) ) );
	for ( const icon of icons ) {
		expect( icon ).toEqual( { width: '16px', height: '16px', stroke: 1.8, hidden: 'true', lucide: true } );
	}
	const fonts = await page.evaluate( async () => {
		await document.fonts.ready;
		return { loaded: ( await document.fonts.load( '400 13px "Inter Variable"' ) ).length, family: getComputedStyle( document.querySelector( '.pigment-story-demo' ) ).fontFamily };
	} );
	expect( fonts.loaded ).toBeGreaterThan( 0 );
	expect( fonts.family ).toContain( 'Inter Variable' );
} );

test( 'isolate follows catalogue selection without changing saved frames', { tag: '@merge' }, async ( { page } ) => {
	await page.setViewportSize( { width: 1440, height: 900 } );
	await page.goto( '/iframe.html?id=patterns-workspace--isolate-tools&viewMode=story' );
	const stage = page.locator( '.pigment-stage' );
	await expect( stage.locator( '.pigment-specimen' ) ).toHaveCount( 3 );
	await page.locator( '.pigment-style-targets' ).getByRole( 'button', { name: 'Elements', exact: true } ).click();
	await page.locator( '.pigment-style-targets' ).getByRole( 'button', { name: 'link', exact: true } ).click();
	await expect( stage.getByRole( 'heading', { name: 'Link' } ) ).toBeVisible();
	await stage.getByRole( 'button', { name: 'hover', exact: true } ).click();
	await expect( page.locator( '.pigment-inspector' ) ).toContainText( 'elements / link / :hover' );
	await page.getByRole( 'button', { name: 'Focus', exact: true } ).click();
	await expect( stage ).toContainText( 'Saved frames: 2' );
	await page.getByRole( 'button', { name: 'Isolate', exact: true } ).click();
	await expect( stage.getByRole( 'button', { name: 'hover', exact: true } ) ).toHaveAttribute( 'aria-pressed', 'true' );
} );
