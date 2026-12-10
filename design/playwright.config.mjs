import { defineConfig } from '@playwright/test';
export default defineConfig( {
	testDir: '.',
	testMatch: '**/*.spec.mjs',
	outputDir: '../design-results',
	snapshotPathTemplate: '{testDir}/baselines/{arg}{ext}',
	use: { baseURL: 'http://127.0.0.1:6006', browserName: 'chromium', deviceScaleFactor: 1 },
	webServer: { command: 'npm run design:serve', cwd: new URL( '..', import.meta.url ).pathname, url: 'http://127.0.0.1:6006/review/', reuseExistingServer: ! process.env.CI },
} );
