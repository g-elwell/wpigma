import { transformWithEsbuild } from 'vite';

export default {
	stories: [ '../design/**/*.stories.jsx' ],
	addons: [ '@storybook/addon-docs' ],
	framework: { name: '@storybook/react-vite', options: { reactDocgen: false } },
	staticDirs: [ { from: '../design/public', to: '/review' } ],
	async viteFinal( config ) {
		// The production WordPress build accepts JSX in .js. Keep that convention.
		config.plugins ||= [];
		config.plugins.unshift( {
			name: 'wpigma-jsx-in-js',
			enforce: 'pre',
			async transform( code, id ) {
				if ( /\/src\/.*\.js$/.test( id ) && ! id.includes( '/node_modules/' ) ) {
					return transformWithEsbuild( code, id, { loader: 'jsx', jsx: 'automatic' } );
				}
			},
		} );
		config.resolve ||= {};
		config.resolve.dedupe = [ ...( config.resolve.dedupe || [] ), 'react', 'react-dom' ];
		return config;
	},
};
