import { ValueField, BoxField, fieldDefinition } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, spacing } from './catalogue';

export default { title: 'Property fields/Borders', component: ValueField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( ValueField ) };
import { NativeBorderField } from '../src/ui/native';
export const Width = { args: { label: "Border width", definition: fieldDefinition( 'styles', 'border', 'width' ), value: '2px', tokens: [] } };
export const Style = { args: { label: "Border style", definition: fieldDefinition( 'styles', 'border', 'style' ), value: 'solid', tokens: [] } };
export const NativeBorder = { render: controlledField( NativeBorderField ), args: { label: 'Top border', value: { color: '#44644a', width: '2px', style: 'solid' } } };
