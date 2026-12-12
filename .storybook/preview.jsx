import '@wordpress/components/build-style/style.css';
import { SlotFillProvider, Popover } from '@wordpress/components';
import '@fontsource-variable/inter';
import '../src/ui/foundations.css';
import '../src/index.css';
import '../src/shell.css';
import '../src/tokens.css';
import '../src/ui/studio.css';
import './preview.css';
import '../design/catalogue.css';

export default {
	parameters: { layout: 'fullscreen', controls: { expanded: true }, options: { storySort: { order: [ 'Foundations', 'Primitives', 'Property fields', 'Compositions', 'Workspace' ] } } },
	decorators: [ ( Story ) => <SlotFillProvider><div id="pigment-root" className="pigment-ui-scope"><Story /><Popover.Slot /></div></SlotFillProvider> ],
};
