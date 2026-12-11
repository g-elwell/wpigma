import { ColourField } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, palette } from './catalogue';

export default { title: 'Property fields/Colour', component: ColourField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( ColourField ) };

export const LinkedToken = { args: { label: 'Text colour', value: 'var:preset|color|moss', tokens: palette } };
export const Custom = { args: { label: 'Background colour', value: '#44644a80', tokens: palette, source: 'override' } };
export const NoPresets = { args: { label: 'Colour', value: '#44644a', tokens: [] } };
export const MissingToken = { args: { label: 'Colour', value: 'var:preset|color|missing', tokens: palette } };
export const Unset = { args: { label: 'Colour', value: undefined, source: 'unset', tokens: palette } };
export const Disabled = { args: { label: 'Colour', value: '#44644a', disabled: true, tokens: palette } };
export const Definition = { args: { label: 'Token value', value: '#44644a', allowTokens: false, inline: true } };
