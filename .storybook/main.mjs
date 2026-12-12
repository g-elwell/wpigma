import { transformWithEsbuild } from 'vite';

export default {
	stories: [ '../design/**/*.stories.jsx' ],
	addons: [ '@storybook/addon-docs' ],
	framework: { name: '@storybook/react-vite', options: { reactDocgen: false } },
	staticDirs: [ { from: '../design/public', to: '/review' } ],
	async viteFinal( config ) {
		config.base = './';
		// WordPress Scripts handles JSX in production, including .js files.
		// Apply one automatic React runtime to every first-party preview module,
		// including the shared decorator and stories, before Vite's JSX transform.
		config.esbuild = { ...config.esbuild, jsx: 'automatic', jsxImportSource: 'react' };
		config.plugins ||= [];
		config.plugins.unshift( {
			name: 'pigment-automatic-jsx',
			enforce: 'pre',
			async transform( code, id ) {
				const path = id.split( '?' )[ 0 ].replaceAll( '\\', '/' );
				if ( ! path.includes( '/node_modules/' ) && /\/(?:src|design|\.storybook)\/.*\.jsx?$/.test( path ) ) {
					return transformWithEsbuild( code, path, { loader: 'jsx', jsx: 'automatic', jsxImportSource: 'react', sourcemap: true } );
				}
			},
		} );
		config.resolve ||= {};
		config.resolve.dedupe = [ ...new Set( [ ...( config.resolve.dedupe || [] ), 'react', 'react-dom' ] ) ];
		return config;
	},
};
