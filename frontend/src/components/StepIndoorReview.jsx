import React from 'react'
import { COOKING_FUELS, OUTDOOR_WINDOWS, PERSONAS } from '../lib/validation.js'
import Field from './Field.jsx'
import Toggle from './Toggle.jsx'

export default function StepIndoorReview({
  values,
  errors,
  touched,
  isSubmitting,
  onFieldChange,
  onTouch,
}) {
  const personaLabel =
    PERSONAS.find((persona) => persona.value === values.persona)?.label || values.persona
  const outdoorWindowLabel =
    OUTDOOR_WINDOWS.find((item) => item.value === values.outdoor_window)?.label ||
    values.outdoor_window
  const cookingFuelLabel =
    COOKING_FUELS.find((item) => item.value === values.cooking_fuel)?.label || values.cooking_fuel

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3 rounded-2xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-800">Indoor air context</legend>
        <Toggle
          id="has-purifier"
          label="Has HEPA air purifier"
          description="A purifier changes the indoor recommendations."
          checked={values.has_purifier}
          disabled={isSubmitting}
          onChange={(value) => onFieldChange('has_purifier', value)}
        />
        <Toggle
          id="cross-ventilation"
          label="Keeps windows open / cross-ventilation"
          description="Helps the backend understand indoor airflow."
          checked={values.cross_ventilation}
          disabled={isSubmitting}
          onChange={(value) => onFieldChange('cross_ventilation', value)}
        />
        <Toggle
          id="sensitive-group"
          label="Sensitive respiratory or health member at home"
          description="Adds extra precautions for vulnerable groups."
          checked={values.sensitive_group}
          disabled={isSubmitting}
          onChange={(value) => onFieldChange('sensitive_group', value)}
        />
      </fieldset>

      <Field
        label="Cooking fuel"
        htmlFor="cooking-fuel"
        error={touched.cooking_fuel ? errors.cooking_fuel : ''}
      >
        <select
          id="cooking-fuel"
          name="cooking_fuel"
          value={values.cooking_fuel}
          disabled={isSubmitting}
          onBlur={() => onTouch('cooking_fuel')}
          onChange={(event) => {
            onFieldChange('cooking_fuel', event.target.value)
            onTouch('cooking_fuel')
          }}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
        >
          {COOKING_FUELS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      <section
        aria-labelledby="summary-heading"
        className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
      >
        <h4 id="summary-heading" className="text-sm font-semibold text-slate-900">
          Review before submitting
        </h4>
        <dl className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <div>
            <dt className="font-medium text-slate-500">City</dt>
            <dd>{values.city || 'Not set'}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Coordinates</dt>
            <dd>
              {values.lat || '-'} , {values.lon || '-'}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Persona</dt>
            <dd>{personaLabel}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Outdoor window</dt>
            <dd>{outdoorWindowLabel}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">HEPA purifier</dt>
            <dd>{values.has_purifier ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Cross-ventilation</dt>
            <dd>{values.cross_ventilation ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Sensitive member</dt>
            <dd>{values.sensitive_group ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Cooking fuel</dt>
            <dd>{cookingFuelLabel}</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
