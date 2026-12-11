import { ValueField, BoxField, fieldDefinition } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, spacing } from './catalogue';

export default { title: 'Property fields/Typography', component: ValueField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( ValueField ) };
export const FontSize = { args: { label: "Font size", definition: fieldDefinition( 'styles', 'typography', 'fontSize' ), value: 'var:preset|font-size|body', tokens: [ { slug: 'body', name: 'Body', size: '16px' }, { slug: 'large', name: 'Large', size: '32px' } ] } };
export const FontFamily = { args: { label: "Font family", definition: fieldDefinition( 'styles', 'typography', 'fontFamily' ), value: 'var:preset|font-family|serif', tokens: [ { slug: 'serif', name: 'Serif', fontFamily: 'Georgia, serif' }, { slug: 'sans', name: 'Sans', fontFamily: 'Arial, sans-serif' } ] } };
export const Weight = { args: { label: "Font weight", definition: fieldDefinition( 'styles', 'typography', 'fontWeight' ), value: '600', tokens: [] } };
export const LineHeight = { args: { label: "Line height", definition: fieldDefinition( 'styles', 'typography', 'lineHeight' ), value: '1.5', tokens: [] } };
export const LetterSpacing = { args: { label: "Letter spacing", definition: fieldDefinition( 'styles', 'typography', 'letterSpacing' ), value: '0.02em', tokens: [] } };
export const Alignment = { args: { label: "Text alignment", definition: fieldDefinition( 'styles', 'typography', 'textAlign' ), value: 'center', tokens: [] } };
export const Columns = { args: { label: "Text columns", definition: fieldDefinition( 'styles', 'typography', 'textColumns' ), value: '2', tokens: [] } };
