import { useArgs } from 'storybook/preview-api';
import { useState } from '@wordpress/element';
import { PropertyRow } from '../src/ui';

export const palette = [
	{ slug: 'ink', name: 'Ink', color: '#20252c' },
	{ slug: 'moss', name: 'Moss', color: '#44644a' },
	{ slug: 'moss-alt', name: 'Moss alternative', color: '#44644a' },
	{ slug: 'paper', name: 'Paper', color: '#faf8f1' },
];
export const spacing = [
	{ slug: 'small', name: 'Small', size: '8px' },
	{ slug: 'medium', name: 'Medium', size: '16px' },
	{ slug: 'large', name: 'Large', size: '32px' },
];
export const fieldArgs = { panelWidth: 320, source: 'inherited' };
export const fieldArgTypes = {
	panelWidth: { control: { type: 'select' }, options: [ 280, 320, 380, 560 ] },
	source: { control: { type: 'radio' }, options: [ 'inherited', 'override', 'unset' ] },
	label: { control: 'text' },
	value: { control: 'object' },
	tokens: { control: 'object' },
	onChange: { control: false },
};
export function FieldPreview( { label, source = 'inherited', panelWidth = 320, value, onReset, children } ) {
	return <div className="pigment-story-demo pigment-catalogue-demo">
		<div className="pigment-inspector pigment-catalogue-panel" style={ { width: panelWidth, maxWidth: '100%' } }>
			<PropertyRow name={ label } source={ source } onReset={ source === 'override' ? onReset : undefined } wide>{ children }</PropertyRow>
		</div>
		<p className="pigment-catalogue-value-label">Stored fixture value</p>
		<pre className="pigment-catalogue-value" data-testid="catalogue-value">{ value === undefined ? 'Not set' : JSON.stringify( value, null, 2 ) }</pre>
	</div>;
}
// Storybook's Controls panel and in-canvas edits share one controlled value.
// Reset returns to the fixture's inherited baseline, not a fictitious live site.
export function controlledField( Component, props = {} ) {
	return function Render( args ) {
		const [ current, updateArgs ] = useArgs();
		const [ baseline ] = useState( args.value );
		const change = ( value ) => updateArgs( { value, source: value === undefined ? 'unset' : 'override' } );
		const reset = () => updateArgs( { value: baseline, source: baseline === undefined ? 'unset' : 'inherited' } );
		return <FieldPreview { ...current } onReset={ reset }>
			<Component { ...props } { ...current } own={ current.source === 'override' ? current.value : undefined } onChange={ change } />
		</FieldPreview>;
	};
}
