import { ValueField, BoxField, fieldDefinition } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, spacing } from './catalogue';

export default { title: 'Property fields/Background and effects', component: ValueField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( ValueField ) };
export const Gradient = { args: { label: "Gradient", definition: fieldDefinition( 'styles', 'color', 'gradient' ), value: 'linear-gradient(90deg, #44644a 0%, #faf8f1 100%)', tokens: [] } };
export const GradientPreset = { args: { label: "Gradient", definition: fieldDefinition( 'styles', 'color', 'gradient' ), value: 'var:preset|gradient|forest', tokens: [ { slug: 'forest', name: 'Forest', gradient: 'linear-gradient(90deg, #44644a, #faf8f1)' } ] } };
export const Shadow = { args: { label: "Box shadow", definition: fieldDefinition( 'styles', '', 'shadow' ), value: '0 4px 12px #0003, 0 2px 4px #0002', tokens: [] } };
export const TextShadow = { args: { label: "Text shadow", definition: fieldDefinition( 'styles', 'typography', 'textShadow' ), value: '1px 2px 4px #0003', tokens: [] } };
export const Position = { args: { label: "Background position", definition: fieldDefinition( 'styles', 'background', 'backgroundPosition' ), value: 'center center', tokens: [] } };
export const Size = { args: { label: "Background size", definition: fieldDefinition( 'styles', 'background', 'backgroundSize' ), value: 'cover', tokens: [] } };
export const Repeat = { args: { label: "Background repeat", definition: fieldDefinition( 'styles', 'background', 'backgroundRepeat' ), value: 'no-repeat', tokens: [] } };
