import React from 'react'
import { OUTDOOR_WINDOWS, PERSONAS } from '../lib/validation.js'
import ChipGroup from './ChipGroup.jsx'
import Field from './Field.jsx'

export default function StepLifestyle({
  values,
  errors,
  touched,
  isSubmitting,
  onFieldChange,
  onTouch,
}) {
  return (
    <div className="space-y-5">
      <ChipGroup
        legend="Lifestyle persona"
        name="persona"
        options={PERSONAS}
        value={values.persona}
        disabled={isSubmitting}
        error={touched.persona ? errors.persona : ''}
        onChange={(value) => {
          onFieldChange('persona', value)
          onTouch('persona')
        }}
      />

      <Field
        label="Main outdoor window"
        htmlFor="outdoor-window"
        error={touched.outdoor_window ? errors.outdoor_window : ''}
      >
        <select
          id="outdoor-window"
          name="outdoor_window"
          value={values.outdoor_window}
          disabled={isSubmitting}
          onBlur={() => onTouch('outdoor_window')}
          onChange={(event) => {
            onFieldChange('outdoor_window', event.target.value)
            onTouch('outdoor_window')
          }}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
        >
          {OUTDOOR_WINDOWS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
    </div>
  )
}
