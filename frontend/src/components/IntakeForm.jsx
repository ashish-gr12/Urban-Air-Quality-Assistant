import React, { useEffect, useRef, useState } from 'react'
import {
  COOKING_FUELS,
  OUTDOOR_WINDOWS,
  PERSONAS,
  PRESETS,
  defaultValues,
  toPayload,
  validateIntake,
  validateLocation,
} from '../lib/validation.js'
import { searchLocations } from '../api/client.js'
import ChipGroup from './ChipGroup.jsx'
import Field from './Field.jsx'
import LocationCombobox from './LocationCombobox.jsx'
import Toggle from './Toggle.jsx'

const STEP_LABELS = ['Location', 'Lifestyle & Exposure', 'Indoor Setup & Submit']

export default function IntakeForm({ onSubmit, isSubmitting }) {
  const [step, setStep] = useState(1)
  const [values, setValues] = useState(defaultValues)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [geoStatus, setGeoStatus] = useState('idle')
  const [geoError, setGeoError] = useState('')
  const [presetMessage, setPresetMessage] = useState('')
  const stepHeadingRef = useRef(null)

  useEffect(() => {
    stepHeadingRef.current?.focus()
  }, [step])

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function touch(field) {
    setTouched((current) => ({ ...current, [field]: true }))
  }

  function applyLocationSuggestion(suggestion) {
    setValues((current) => ({
      ...current,
      city: suggestion.city || suggestion.name,
      lat: String(suggestion.lat),
      lon: String(suggestion.lon),
    }))
    setErrors({})
    setTouched((current) => ({ ...current, city: true, lat: true, lon: true }))
  }

  function applyPreset(preset) {
    setValues(preset)
    setErrors({})
    setTouched({})
    setPresetMessage(`${preset.city} preset applied. Review the summary and submit.`)
    setStep(3)
    onSubmit(toPayload(preset))
  }

  async function useLocation() {
    setGeoError('')
    if (!navigator.geolocation) {
      setGeoStatus('error')
      setGeoError('Geolocation is not supported by this browser.')
      return
    }

    setGeoStatus('loading')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setValues((current) => ({
          ...current,
          city: current.city.trim() ? current.city : 'Current location',
          lat: position.coords.latitude.toFixed(4),
          lon: position.coords.longitude.toFixed(4),
        }))
        setGeoStatus('success')
        setTouched((current) => ({ ...current, city: true, lat: true, lon: true }))
      },
      (error) => {
        setGeoStatus('error')
        setGeoError(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was denied. Enter coordinates manually.'
            : 'Unable to get your location. Enter coordinates manually.',
        )
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  function goNext() {
    const validation = validateLocation(values)
    setErrors(validation.errors)
    setTouched((current) => ({ ...current, city: true, lat: true, lon: true }))
    if (!validation.isValid) return
    setStep((current) => Math.min(3, current + 1))
  }

  function goBack() {
    setStep((current) => Math.max(1, current - 1))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    let nextValues = values

    const locationValidation = validateLocation(nextValues)
    if (!locationValidation.isValid && nextValues.city.trim()) {
      try {
        const results = await searchLocations(nextValues.city)
        if (results.length > 0) {
          const [first] = results
          nextValues = {
            ...nextValues,
            city: first.city,
            lat: String(first.lat),
            lon: String(first.lon),
          }
          setValues(nextValues)
          setTouched((current) => ({ ...current, city: true, lat: true, lon: true }))
        }
      } catch {
        // Keep the existing validation error below.
      }
    }

    const validation = validateIntake(nextValues)
    setErrors(validation.errors)
    setTouched({
      city: true,
      lat: true,
      lon: true,
      persona: true,
      cooking_fuel: true,
      outdoor_window: true,
    })

    if (!validation.isValid) return
    onSubmit(toPayload(nextValues))
  }

  const locationValidation = validateLocation(values)
  const canAdvance = locationValidation.isValid
  const fullValidation = validateIntake(values)
  const canSubmit = fullValidation.isValid && !isSubmitting
  const personaLabel =
    PERSONAS.find((persona) => persona.value === values.persona)?.label || values.persona

  return (
    <form
      aria-labelledby="intake-heading"
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="space-y-2">
        <h2 id="intake-heading" className="text-2xl font-semibold text-slate-950">
          Your air-quality profile
        </h2>
        <p className="text-sm leading-6 text-slate-600">
          Complete the three steps below. Presets fill everything and jump to review.
        </p>
      </div>

      <nav aria-label="Form steps">
        <ol className="grid gap-2 sm:grid-cols-3">
          {STEP_LABELS.map((label, index) => {
            const stepNumber = index + 1
            const active = step === stepNumber
            return (
              <li
                key={label}
                aria-current={active ? 'step' : undefined}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  active
                    ? 'border-blue-600 bg-blue-50 font-semibold text-blue-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                Step {stepNumber}: {label}
              </li>
            )
          })}
        </ol>
      </nav>

      {presetMessage && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" role="status">
          {presetMessage}
        </p>
      )}

      <div aria-live="polite" className="space-y-6">
        <h3
          ref={stepHeadingRef}
          tabIndex={-1}
          className="text-xl font-semibold text-slate-950 focus:outline-none"
        >
          Step {step} of 3: {STEP_LABELS[step - 1]}
        </h3>

        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-3" aria-label="Quick demo presets">
              <button
                type="button"
                className="min-h-11 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
                disabled={isSubmitting}
                onClick={() => applyPreset(PRESETS.puneCommuter)}
              >
                Pune Commuter
              </button>
              <button
                type="button"
                className="min-h-11 rounded-lg border border-red-200 bg-red-50 px-5 py-2 text-sm font-semibold text-red-900 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
                disabled={isSubmitting}
                onClick={() => applyPreset(PRESETS.delhiFamily)}
              >
                Delhi Family (Severe Smog)
              </button>
            </div>

            <Field
              label="City, district, or village"
              htmlFor="city"
              error={touched.city ? errors.city : ''}
              hint="Type at least two characters to search."
            >
              <LocationCombobox
                id="city"
                value={values.city}
                disabled={isSubmitting}
                onChange={(value) => {
                  updateField('city', value)
                  touch('city')
                }}
                onSelect={applyLocationSuggestion}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Latitude"
                htmlFor="lat"
                error={touched.lat ? errors.lat : ''}
                hint="-90 to 90"
              >
                <input
                  id="lat"
                  name="lat"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="-90"
                  max="90"
                  value={values.lat}
                  disabled={isSubmitting}
                  onBlur={() => touch('lat')}
                  onChange={(event) => updateField('lat', event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </Field>

              <Field
                label="Longitude"
                htmlFor="lon"
                error={touched.lon ? errors.lon : ''}
                hint="-180 to 180"
              >
                <input
                  id="lon"
                  name="lon"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="-180"
                  max="180"
                  value={values.lon}
                  disabled={isSubmitting}
                  onBlur={() => touch('lon')}
                  onChange={(event) => updateField('lon', event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </Field>
            </div>

            <button
              type="button"
              className="min-h-11 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
              disabled={isSubmitting || geoStatus === 'loading'}
              onClick={useLocation}
            >
              {geoStatus === 'loading' ? 'Getting location...' : 'Use My Location'}
            </button>
            {geoStatus === 'error' && (
              <p className="text-sm font-medium text-red-700" role="alert">
                {geoError}
              </p>
            )}
            {geoStatus === 'success' && (
              <p className="text-sm text-green-700" aria-live="polite">
                Location filled. Review city and coordinates before submitting.
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <ChipGroup
              legend="Lifestyle persona"
              name="persona"
              options={PERSONAS}
              value={values.persona}
              disabled={isSubmitting}
              onChange={(value) => {
                updateField('persona', value)
                touch('persona')
              }}
            />
            {touched.persona && errors.persona && (
              <p className="text-sm font-medium text-red-700" role="alert">
                {errors.persona}
              </p>
            )}

            <Field label="Main outdoor window" htmlFor="outdoor-window">
              <select
                id="outdoor-window"
                name="outdoor_window"
                value={values.outdoor_window}
                disabled={isSubmitting}
                onBlur={() => touch('outdoor_window')}
                onChange={(event) => {
                  updateField('outdoor_window', event.target.value)
                  touch('outdoor_window')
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
            {touched.outdoor_window && errors.outdoor_window && (
              <p className="text-sm font-medium text-red-700" role="alert">
                {errors.outdoor_window}
              </p>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <fieldset className="space-y-3 rounded-2xl border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">
                Indoor air context
              </legend>
              <Toggle
                id="has-purifier"
                label="Has HEPA air purifier"
                description="A purifier changes the indoor recommendations."
                checked={values.has_purifier}
                disabled={isSubmitting}
                onChange={(value) => updateField('has_purifier', value)}
              />
              <Toggle
                id="cross-ventilation"
                label="Keeps windows open / cross-ventilation"
                description="Helps the backend understand indoor airflow."
                checked={values.cross_ventilation}
                disabled={isSubmitting}
                onChange={(value) => updateField('cross_ventilation', value)}
              />
              <Toggle
                id="sensitive-group"
                label="Sensitive respiratory or health member at home"
                description="Adds extra precautions for vulnerable groups."
                checked={values.sensitive_group}
                disabled={isSubmitting}
                onChange={(value) => updateField('sensitive_group', value)}
              />
            </fieldset>

            <Field label="Cooking fuel" htmlFor="cooking-fuel">
              <select
                id="cooking-fuel"
                name="cooking_fuel"
                value={values.cooking_fuel}
                disabled={isSubmitting}
                onBlur={() => touch('cooking_fuel')}
                onChange={(event) => {
                  updateField('cooking_fuel', event.target.value)
                  touch('cooking_fuel')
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
            {touched.cooking_fuel && errors.cooking_fuel && (
              <p className="text-sm font-medium text-red-700" role="alert">
                {errors.cooking_fuel}
              </p>
            )}

            <section aria-labelledby="summary-heading" className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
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
                  <dd>
                    {OUTDOOR_WINDOWS.find((item) => item.value === values.outdoor_window)?.label ||
                      values.outdoor_window}
                  </dd>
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
                  <dd>
                    {COOKING_FUELS.find((item) => item.value === values.cooking_fuel)?.label ||
                      values.cooking_fuel}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          {step > 1 ? (
            <button
              type="button"
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              onClick={goBack}
              disabled={isSubmitting}
            >
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              className="min-h-11 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={goNext}
              disabled={!canAdvance || isSubmitting}
            >
              Next
            </button>
          ) : (
            <button
              type="submit"
              className="min-h-11 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!canSubmit}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? 'Analyzing air quality...' : 'Analyze Smog & Build Plan'}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}