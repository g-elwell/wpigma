import { ValueField, BoxField, fieldDefinition } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, spacing } from './catalogue';

export default { title: 'Property fields/Dimensions', component: ValueField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( ValueField ) };
export const Width = { args: { label: "Width", definition: fieldDefinition( 'styles', 'dimensions', 'width' ), value: 'var:preset|dimension|content', tokens: [ { slug: 'content', name: 'Content', size: '720px' }, { slug: 'wide', name: 'Wide', size: '1200px' } ] } };
export const Height = { args: { label: "Minimum height", definition: fieldDefinition( 'styles', 'dimensions', 'minHeight' ), value: '50vh', tokens: [] } };
export const AspectRatio = { args: { label: "Aspect ratio", definition: fieldDefinition( 'styles', 'dimensions', 'aspectRatio' ), value: 'var:preset|aspect-ratio|wide', tokens: [ { slug: 'square', name: 'Square', ratio: '1/1' }, { slug: 'wide', name: 'Wide', ratio: '16/9' } ] } };
export const CustomExpression = { args: { label: "Width", definition: fieldDefinition( 'styles', 'dimensions', 'width' ), value: 'calc(100% - 32px)', tokens: [] } };
