import { ValueField, BoxField, fieldDefinition } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, spacing } from './catalogue';

export default { title: 'Property fields/Border radius', component: BoxField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( BoxField ) };
export const Native = { args: { label: "Border radius", definition: fieldDefinition( 'styles', 'border', 'radius' ), value: '12px', tokens: [] } };
export const Corners = { args: { label: "Border radius", definition: fieldDefinition( 'styles', 'border', 'radius' ), value: { topLeft: '4px', topRight: '16px', bottomRight: '24px', bottomLeft: '8px' }, tokens: [] } };
export const Preset = { args: { label: "Border radius", definition: fieldDefinition( 'styles', 'border', 'radius' ), value: 'var:preset|border-radius|soft', tokens: [ { slug: 'soft', name: 'Soft', size: '8px' }, { slug: 'round', name: 'Round', size: '24px' } ] } };
export const Expression = { args: { label: "Border radius", definition: fieldDefinition( 'styles', 'border', 'radius' ), value: 'clamp(4px, 2vw, 24px)', tokens: [] } };
