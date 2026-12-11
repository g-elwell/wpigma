import { ValueField, BoxField, fieldDefinition } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, spacing } from './catalogue';

export default { title: 'Property fields/Spacing', component: BoxField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( BoxField ) };
export const Linked = { args: { label: "Padding", definition: fieldDefinition( 'styles', 'spacing', 'padding' ), value: 'var:preset|spacing|medium', tokens: spacing } };
export const MixedSides = { args: { label: "Margin", definition: fieldDefinition( 'styles', 'spacing', 'margin' ), value: { top: '8px', right: '16px', bottom: '24px', left: '16px' }, tokens: spacing, source: 'override' } };
export const Gap = { args: { label: "Block gap", definition: fieldDefinition( 'styles', 'spacing', 'blockGap' ), value: { top: '8px', left: '16px' }, tokens: spacing } };
export const Advanced = { args: { label: "Padding", definition: fieldDefinition( 'styles', 'spacing', 'padding' ), value: { top: 'clamp(8px, 2vw, 24px)', right: '16px' }, tokens: [] } };
