import { ChromeIcon, Brand, DraftStatus } from '../src/ui';
import { Tokens } from './Foundations.stories';

export default { title: 'Foundations/Interface' };
export const DesignTokens = { render: Tokens.render };
export const Identity = { render: () => <div className="pigment-story-demo"><Brand themeName="Twenty Twenty-Five" /><div className="pigment-story-row"><DraftStatus /><DraftStatus saved /><DraftStatus dirty /></div></div> };
export const Icons = { render: () => <div className="pigment-story-demo pigment-story-samples">{ [ 'tokens', 'global', 'palette', 'styles', 'settings', 'layers', 'inspector', 'plus', 'minus', 'back', 'swap', 'external', 'check', 'chevronDown', 'chevronRight', 'frame', 'block', 'text', 'image', 'group', 'reset', 'more' ].map( name => <div key={ name }><ChromeIcon name={ name } /><code>{ name }</code></div> ) }</div> };
