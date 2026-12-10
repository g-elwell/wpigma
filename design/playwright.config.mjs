import { defineConfig } from '@playwright/test';
export default defineConfig( {
	testDir: '.',
	testMatch: '**/*.spec.mjs',
	outputDir: '../design-results',
	snapshotPathTemplate: '{testDir}/baselines/{projectName}/{arg}{ext}',
	projects: [ { name: 'chromium', use: { browserName: 'chromium' } }, { name: 'webkit', use: { browserName: 'webkit' } } ],
	workers: process.env.CI ? 2 : undefined,
	expect: { timeout: 15000 },
	use: { baseURL: 'http://127.0.0.1:6006', deviceScaleFactor: 1, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
	webServer: { command: 'pnpm run design:serve', cwd: new URL( '..', import.meta.url ).pathname, url: 'http://127.0.0.1:6006/review/', reuseExistingServer: ! process.env.CI },
} );
