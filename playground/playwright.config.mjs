import { defineConfig } from '@playwright/test';

export default defineConfig( {
	testDir: '.',
	testMatch: 'homepage.spec.mjs',
	timeout: 240000,
	expect: { timeout: 30000 },
	workers: 1,
	outputDir: '../playground-results',
	use: {
		browserName: 'chromium',
		viewport: { width: 1440, height: 1000 },
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
} );
