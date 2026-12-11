import { StructuredSettingsField, UnitsField } from '../src/ui';
import { ToggleControl } from '@wordpress/components';
import { controlledField, fieldArgs, fieldArgTypes } from './catalogue';

export default { title: 'Property fields/Settings', component: StructuredSettingsField, args: fieldArgs, argTypes: fieldArgTypes, render: controlledField( StructuredSettingsField ) };
export const FluidTypography = { args: { label: 'Fluid typography', kind: 'fluid', value: { minFontSize: '14px', minViewportWidth: '320px', maxViewportWidth: '1440px' } } };
export const SpacingScale = { args: { label: 'Spacing scale', kind: 'scale', value: { operator: '*', increment: 1.5, steps: 7, mediumStep: 1.5, unit: 'rem' } } };
export const TextIndent = { args: { label: 'Text indent', kind: 'setting-choice', value: 'subsequent' } };
export const AllowedUnits = { render: controlledField( UnitsField ), args: { label: 'Allowed units', value: [ 'px', 'rem' ] } };
function Capability( { label, value, onChange } ) { return <ToggleControl label={ label } checked={ !! value } onChange={ onChange } />; }
export const CapabilityToggle = { render: controlledField( Capability ), args: { label: 'Enable custom colours', value: true } };
