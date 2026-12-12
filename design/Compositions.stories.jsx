import { useState } from '@wordpress/element';
import { Button, TextControl } from '@wordpress/components';
import { FrameSettings } from '../src/ui/frame-settings';
import { PropertyRow } from '../src/ui';
import { NavigationPanel, DesignTokens, Properties, CanvasTools } from './Workspace.stories';
import { Overlays } from './Foundations.stories';

export default { title: 'Compositions/Inspector and frames' };
export const Navigation = { render: NavigationPanel.render };
export const TokenEditor = { render: DesignTokens.render };
export const Inspector = { render: Properties.render };
export const Canvas = { render: CanvasTools.render };
export const Dialogs = { render: Overlays.render };
export const PropertyStates = { render: function Render() { const [ value, setValue ] = useState( '16px' ); return <div className="pigment-story-demo pigment-inspector"><PropertyRow name="Inherited" source="inherited"><TextControl label="Inherited" hideLabelFromVision value="16px" disabled /></PropertyRow><PropertyRow name="Override" source="override" onReset={ () => setValue( '16px' ) }><TextControl label="Override" hideLabelFromVision value={ value } onChange={ setValue } /></PropertyRow><PropertyRow name="Unset" source="unset"><TextControl label="Unset" hideLabelFromVision value="" disabled /></PropertyRow></div>; } };
const data = { posts: [ { id: 'page:1', title: 'Homepage' }, { id: 'post:2', title: 'Field notes' } ], templates: [ { id: 'theme//index', title: 'Index' }, { id: 'theme//single', title: 'Single' } ], parts: [ { id: 'theme//header', title: 'Header' } ], patterns: [ { id: 'registered:hero', title: 'Hero' } ] };
export const FrameDialog = { args: { adding: true, source: 'post' }, argTypes: { adding: { control: 'boolean' }, source: { control: 'select', options: [ 'post', 'block', 'template', 'part', 'pattern', 'composition', 'style-book', 'url' ] } }, render: function Render( args ) { const [ open, setOpen ] = useState( true ); const [ applied, setApplied ] = useState( null ); const frame = { name: 'Homepage', source: args.source, record: args.source === 'post' ? 'page:1' : '', block: 'core/heading', renderer: args.source === 'url' ? 'frontend' : 'editor', width: 1200, height: 800, heightMode: 'auto', post: '', url: '' }; return <div className="pigment-story-demo"><Button variant="primary" onClick={ () => setOpen( true ) }>Open frame dialog</Button><pre data-testid="frame-fixture-value">{ JSON.stringify( applied, null, 2 ) }</pre>{ open && <FrameSettings key={ args.source + args.adding } frame={ frame } adding={ args.adding } data={ data } blockTypes={ [ { name: 'core/heading', title: 'Heading' }, { name: 'core/paragraph', title: 'Paragraph' } ] } home="https://example.test/" onClose={ () => setOpen( false ) } onApply={ ( next ) => { setApplied( next ); setOpen( false ); } } /> }</div>; } };
