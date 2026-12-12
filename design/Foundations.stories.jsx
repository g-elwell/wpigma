import { Button, TextControl, SelectControl, ToggleControl, Modal, Notice } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { Brand, DraftStatus, NavigationRow, InspectorHeading, ColourField, ValueField, BoxField, UnitsField, ImageValueField, DuotoneField, SearchSelect, fieldDefinition } from '../src/ui';

export default { title: 'Compositions/Reference suites', id: 'foundations-interface-tokens' };

const colours = [ 'surface', 'subtle', 'canvas', 'border', 'ink', 'muted', 'accent', 'selected', 'warning-surface', 'hover', 'control-edge', 'danger' ];
export const Tokens = {
	render: () => <div className="pigment-story-demo"><h1>Interface foundations</h1><p>Application chrome only; not the theme under edit.</p><div className="pigment-story-samples">{ colours.map( ( name ) => <div key={ name } className="pigment-story-sample"><span style={ { background: 'var(--pigment-' + name + ')' } } /><strong>{ name }</strong><code>--pigment-{ name }</code></div> ) }</div><h2>Type and spacing</h2><InspectorHeading title="Panel heading" description="Secondary information" /><p style={ { fontWeight: 'var(--pigment-weight-regular)' } }>Standard interface text · 13px / regular</p><p style={ { fontWeight: 'var(--pigment-weight-medium)' } }>Control label · 13px / medium</p><p style={ { fontSize: 'var(--pigment-text-title)', fontWeight: 'var(--pigment-weight-semibold)' } }>Dialog title · 16px / semibold</p><p style={ { fontSize: 'var(--pigment-text-small)', color: 'var(--pigment-muted)' } }>Muted metadata · 12px / regular</p>{ [ 1, 2, 3, 4, 5, 6 ].map( ( n ) => <div key={ n } className="pigment-story-row"><code>space-{ n }</code><span style={ { background: 'var(--pigment-accent)', height: 12, width: 'var(--pigment-space-' + n + ')' } } /></div> ) }</div>,
};

function ControlsDemo() {
	const [ value, setValue ] = useState( '16px' );
	const [ enabled, setEnabled ] = useState( true );
	const [ selected, setSelected ] = useState( 'default' );
	return <div className="pigment-story-demo"><h1>Native controls and Pigment states</h1><div className="pigment-story-row"><Button variant="primary">Publish</Button><Button variant="secondary">Save draft</Button><Button variant="tertiary">Undo</Button><Button disabled variant="primary">Disabled</Button><Button isDestructive>Delete</Button></div><div className="pigment-story-row"><Brand themeName="Twenty Twenty-Five" /><DraftStatus saved /><DraftStatus dirty /></div><div className="pigment-story-panel"><InspectorHeading title="Typography" description="Active theme" /><div style={ { padding: 12 } }><TextControl label="Font size" value={ value } onChange={ setValue } /><SelectControl label="Variation" value={ selected } options={ [ { label: 'Default', value: 'default' }, { label: 'Alternative', value: 'alt' } ] } onChange={ setSelected } /><ToggleControl label="Enable custom size" checked={ enabled } onChange={ setEnabled } /><NavigationRow active={ enabled } onClick={ () => setEnabled( ! enabled ) }>Selected row</NavigationRow></div></div></div>;
}
export const Controls = { render: () => <ControlsDemo /> };

function OverlayDemo() {
	const [ open, setOpen ] = useState( false );
	return <div className="pigment-story-demo"><h1>Dialogs and feedback</h1><div className="pigment-story-row"><Button variant="primary" onClick={ () => setOpen( true ) }>Review publication</Button><Button isBusy disabled>Saving draft</Button></div><Notice status="warning" isDismissible={ false }>This draft contains unpublished changes.</Notice><Notice status="error" isDismissible={ false }>Preview could not be loaded. Try refreshing the frame.</Notice>{ open && <Modal title="Publish styles?" onRequestClose={ () => setOpen( false ) }><p>This replaces the live Global Styles overrides for the active theme. Existing theme files are not changed.</p><div className="pigment-story-row"><Button variant="secondary" onClick={ () => setOpen( false ) }>Cancel</Button><Button variant="primary" disabled>Publish live</Button></div></Modal> }</div>;
}
export const Overlays = { render: () => <OverlayDemo /> };

function ColourFieldDemo() {
	const tokens = [
		{ slug: 'ink', name: 'Ink', color: '#20252c' },
		{ slug: 'paper', name: 'Paper', color: '#faf8f1' },
		{ slug: 'moss', name: 'Moss', color: '#44644a' },
		{ slug: 'moss-alt', name: 'Moss alternative', color: '#44644a' },
		{ slug: 'clay', name: 'Clay', color: '#bd7757' },
	];
	const [ text, setText ] = useState( 'var:preset|color|ink' );
	const [ background, setBackground ] = useState( '#faf8f1' );
	const [ border, setBorder ] = useState( undefined );
	const [ literal, setLiteral ] = useState( '#44644a' );
	return <div className="pigment-story-demo"><h1>Colour field</h1><p>Linked design tokens and custom colours share one control.</p><div className="pigment-story-panel" style={ { padding: 16 } }><h2>Text</h2><ColourField label="Text colour" value={ text } tokens={ tokens } onChange={ setText } /><code data-testid="text-value">{ text }</code><h2>Background</h2><ColourField label="Background colour" value={ background } tokens={ tokens } onChange={ setBackground } /><code data-testid="background-value">{ background }</code><h2>Border</h2><ColourField label="Border colour" value={ border } tokens={ tokens } onChange={ setBorder } /><code data-testid="border-value">{ border }</code><h2>Unavailable token</h2><ColourField label="Missing colour" value="var:preset|color|removed" tokens={ tokens } onChange={ () => {} } /><h2>Literal token definition</h2><ColourField label="Token value" value={ literal } onChange={ setLiteral } allowTokens={ false } inline /><code data-testid="literal-value">{ literal }</code></div></div>;
}
export const ColourFields = { render: () => <ColourFieldDemo /> };

function ValueFieldsDemo() {
	const spacing = [ { slug: 'small', name: 'Small', size: '8px' }, { slug: 'medium', name: 'Medium', size: '16px' }, { slug: 'large', name: 'Large', size: '32px' } ];
	const radii = [ { slug: 'soft', name: 'Soft', size: '8px' }, { slug: 'rounded', name: 'Rounded', size: '24px' } ];
	const sizes = [ { slug: 'body', name: 'Body', size: '16px' }, { slug: 'heading', name: 'Heading', size: '32px' } ];
	const [ radius, setRadius ] = useState( '8px' );
	const [ plainRadius, setPlainRadius ] = useState( '12px' );
	const [ plainColour, setPlainColour ] = useState( '#44644a' );
	const [ padding, setPadding ] = useState( { top: '8px', right: '16px', bottom: '8px', left: '16px' } );
	const [ size, setSize ] = useState( 'var:preset|font-size|body' );
	const [ align, setAlign ] = useState( 'left' );
	const [ position, setPosition ] = useState( 'center center' );
	const [ image, setImage ] = useState( { url: '/initial.jpg' } );
	const [ units, setUnits ] = useState( [ 'px', 'rem' ] );
	const [ shadow, setShadow ] = useState( 'none' );
	return <div className="pigment-story-demo"><h1>Shared value fields</h1><p>Preset-first controls using native WordPress values.</p><div className="pigment-story-panel" style={ { padding: 16, display: 'grid', gap: 20 } }><section><h2>Border radius</h2><BoxField label="Radius" value={ radius } own={ radius } definition={ fieldDefinition( 'styles', 'border', 'radius' ) } tokens={ radii } onChange={ setRadius } /><code data-testid="radius-value">{ JSON.stringify( radius ) }</code></section><section><h2>Radius without tokens</h2><BoxField label="Plain radius" value={ plainRadius } own={ plainRadius } definition={ fieldDefinition( 'styles', 'border', 'radius' ) } tokens={ [] } onChange={ setPlainRadius } /><code data-testid="plain-radius-value">{ JSON.stringify( plainRadius ) }</code></section><section><h2>Colour without tokens</h2><ColourField label="Plain colour" value={ plainColour } tokens={ [] } onChange={ setPlainColour } /></section><section><h2>Padding</h2><BoxField label="Padding" value={ padding } own={ padding } definition={ fieldDefinition( 'styles', 'spacing', 'padding' ) } tokens={ spacing } onChange={ setPadding } /><code data-testid="padding-value">{ JSON.stringify( padding ) }</code></section><section><h2>Font size</h2><ValueField label="Font size" value={ size } definition={ fieldDefinition( 'styles', 'typography', 'fontSize' ) } tokens={ sizes } onChange={ setSize } /><code data-testid="size-value">{ size }</code></section><section><h2>Alignment</h2><ValueField label="Alignment" value={ align } definition={ fieldDefinition( 'styles', 'typography', 'textAlign' ) } onChange={ setAlign } /><code data-testid="align-value">{ align }</code></section><section><h2>Background position</h2><ValueField label="Position" value={ position } definition={ fieldDefinition( 'styles', 'background', 'backgroundPosition' ) } onChange={ setPosition } /><code data-testid="position-value">{ position }</code></section><section><h2>Background image</h2><ImageValueField label="Background image" value={ image } selectImage={ ( choose ) => choose( '/selected.jpg' ) } onChange={ setImage } /><code data-testid="image-value">{ image.url }</code></section><section><h2>Shadow</h2><ValueField label="Shadow" value={ shadow } definition={ fieldDefinition( 'styles', '', 'shadow' ) } tokens={ [ { slug: 'soft', name: 'Soft', shadow: '0 3px 12px #0003' } ] } onChange={ setShadow } /><code data-testid="shadow-value">{ shadow }</code></section><section><h2>Allowed units</h2><UnitsField value={ units } onChange={ setUnits } /></section></div></div>;
}
export const ValueFields = { render: () => <ValueFieldsDemo /> };

function NativeSuiteDemo() {
	const [ spacing, setSpacing ] = useState( { top: '8px', right: '16px', bottom: '8px', left: '16px' } );
	const [ radius, setRadius ] = useState( '12px' );
	const [ filter, setFilter ] = useState( undefined );
	const [ content, setContent ] = useState( '1' );
	const [ family, setFamily ] = useState( 'var:preset|font-family|serif' );
	return <div className="pigment-story-demo"><h1>Native component adapters</h1><div className="pigment-story-panel" style={ { padding: 16, display: 'grid', gap: 24 } }>
		<section><h2>Native spacing</h2><BoxField label="Padding" value={ spacing } own={ spacing } definition={ fieldDefinition( 'styles', 'spacing', 'padding' ) } tokens={ [ { slug: 'small', name: 'Small', size: '8px' }, { slug: 'large', name: 'Large', size: '32px' } ] } onChange={ setSpacing } /><code data-testid="native-spacing">{ JSON.stringify( spacing ) }</code></section>
		<section><h2>Native radius</h2><BoxField label="Radius" value={ radius } own={ radius } definition={ fieldDefinition( 'styles', 'border', 'radius' ) } tokens={ [] } onChange={ setRadius } /><code data-testid="native-radius">{ JSON.stringify( radius ) }</code></section>
		<section><h2>Duotone</h2><DuotoneField label="Duotone" value={ filter } tokens={ [ { slug: 'moss', name: 'Moss', colors: [ '#203020', '#e4f0d4' ] } ] } onChange={ setFilter } /><code data-testid="native-duotone">{ JSON.stringify( filter ) }</code></section>
		<section><h2>Content search</h2><SearchSelect label="Content" value={ content } options={ [ { value: '1', label: 'Homepage' }, { value: '2', label: 'Contact us' }, { value: '3', label: 'About us' } ] } onChange={ setContent } /><code data-testid="native-content">{ content }</code></section>
		<section><h2>Font families</h2><ValueField label="Font family" value={ family } definition={ fieldDefinition( 'styles', 'typography', 'fontFamily' ) } tokens={ [ { slug: 'serif', name: 'Serif', fontFamily: 'Georgia, serif' }, { slug: 'sans', name: 'Sans', fontFamily: 'Arial, sans-serif' } ] } onChange={ setFamily } /><code data-testid="native-family">{ family }</code></section>
	</div></div>;
}
export const NativeSuite = { render: () => <NativeSuiteDemo /> };
