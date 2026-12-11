import { ImageValueField, DuotoneField } from '../src/ui';
import { controlledField, fieldArgs, fieldArgTypes, palette } from './catalogue';

export default { title: 'Property fields/Images and filters', component: ImageValueField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( ImageValueField ) };
export const BackgroundImage = { render: controlledField( ImageValueField, { selectImage: ( choose ) => choose( '/selected.jpg' ) } ), args: { label: 'Background image', value: { url: '/initial.jpg' } } };
export const Duotone = { render: controlledField( DuotoneField ), args: { label: 'Duotone', value: [ '#203020', '#e4f0d4' ], colours: palette, tokens: [ { slug: 'moss', name: 'Moss', colors: [ '#203020', '#e4f0d4' ] } ] } };
