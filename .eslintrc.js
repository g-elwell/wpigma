module.exports = {
	extends: [ 'plugin:@wordpress/eslint-plugin/recommended' ],
	rules: {
		'@wordpress/i18n-text-domain': [ 'error', { allowedTextDomain: 'pigment' } ],
		// WordPress Scripts externalises this declared WordPress dependency.
		// Its package exports are not understood by the legacy ESLint resolver.
		'import/no-unresolved': [ 'error', { ignore: [ '^@wordpress/block-editor$' ] } ],
	},
};
