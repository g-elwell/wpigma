import '@wordpress/components/build-style/style.css';
import { SlotFillProvider, Popover } from '@wordpress/components';
import '../src/ui/foundations.css';
import '../src/index.css';
import '../src/shell.css';
import '../src/tokens.css';
import '../src/ui/studio.css';
import './preview.css';

export default {
	parameters: { layout: 'fullscreen', controls: { expanded: true } },
	decorators: [ ( Story ) => <SlotFillProvider><div id="wpigma-root" className="wpigma-ui-scope"><Story /><Popover.Slot /></div></SlotFillProvider> ],
};
