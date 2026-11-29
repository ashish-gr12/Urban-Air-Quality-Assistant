import React from 'react'
import { useState } from 'react'
import {
  CITY_LOOKUP,
  COOKING_FUELS,
  OUTDOOR_WINDOWS,
  PERSONAS,
  PRESETS,
  defaultValues,
  toPayload,
  validateIntake,
} from '../lib/validation.js'
import ChipGroup from './ChipGroup.jsx'
import Field from './Field.jsx'
import Toggle from './Toggle.jsx'

export default function IntakeForm({ onSubmit, isSubmitting }) {
  const [values, setValues] = useState(defaultValues)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [geoStatus, setGeoStatus] = useState('idle')
  const [geoError, setGeoError] = useState('')

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function touch(field) {
    setTouched((current) => ({ ...current, [field]: true }))
  }

  function applyCity(city) {
    const match = CITY_LOOKUP.find((item) => item.name === city)
    setValues((current) => ({
      ...current,
      city,
      lat: match ? String(match.lat) : current.lat,
      lon: match ? String(match.lon) : current.lon,
    }))
  }

  function applyPreset(preset) {
    setValues(preset)
    setErrors({})
    setTouched({})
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

  function handleSubmit(event) {
    event.preventDefault()
    const validation = validateIntake(values)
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
    onSubmit(toPayload(values))
  }

  const validation = validateIntake(values)
  const canSubmit = validation.isValid && !isSubmitting

  return (
    <form
      aria-labelledby="intake-heading"
      className="glass-panel space-y-6 rounded-[2rem] p-6 shadow-2xl shadow-slate-950/30 sm:p-8"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="space-y-2">
        <h2 id="intake-heading" className="text-2xl font-semibold tracking-tight text-white">
          Your air-quality profile
        </h2>
        <p className="text-sm leading-6 text-slate-300">
          Tap a preset for a one-second demo, or fill the form manually.
        </p>
      </div>

      <div className="flex flex-wrap gap-3" aria-label="Quick demo presets">
        <button
          type="button"
          className="min-h-11 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-sky-950/30 transition hover:-translate-y-0.5 hover:shadow-sky-500/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:opacity-60"
          disabled={isSubmitting}
          onClick={() => applyPreset(PRESETS.puneCommuter)}
        >
          Pune Commuter
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-rose-300/30 bg-rose-500/10 px-5 py-2 text-sm font-semibold text-rose-100 transition hover:-translate-y-0.5 hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300 disabled:opacity-60"
          disabled={isSubmitting}
          onClick={() => applyPreset(PRESETS.delhiFamily)}
        >
          Delhi Family (Severe Smog)
        </button>
      </div>

      <fieldset className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-200">Location</legend>

        <Field label="Common city" htmlFor="city-lookup" hint="Optional shortcut for coordinates.">
          <select
            id="city-lookup"
            className="min-h-11 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            defaultValue=""
            onChange={(event) => {
              if (event.target.value) applyCity(event.target.value)
            }}
            disabled={isSubmitting}
          >
            <option value="">Choose a city</option>
            {CITY_LOOKUP.map((city) => (
              <option key={city.name} value={city.name}>
                {city.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="City"
          htmlFor="city"
          error={touched.city ? errors.city : ''}
          hint="Required."
        >
          <input
            id="city"
            name="city"
            type="text"
            value={values.city}
            disabled={isSubmitting}
            onBlur={() => touch('city')}
            onChange={(event) => updateField('city', event.target.value)}
            className="min-h-11 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            autoComplete="address-level2"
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
              className="min-h-11 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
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
              className="min-h-11 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
            />
          </Field>
        </div>

        <button
          type="button"
          className="min-h-11 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-60"
          disabled={isSubmitting || geoStatus === 'loading'}
          onClick={useLocation}
        >
          {geoStatus === 'loading' ? 'Getting location...' : 'Use My Location'}
        </button>
        {geoStatus === 'error' && (
          <p className="text-sm font-medium text-red-300" role="alert">
            {geoError}
          </p>
        )}
        {geoStatus === 'success' && (
          <p className="text-sm text-emerald-300" aria-live="polite">
            Location filled. Review city and coordinates before submitting.
          </p>
        )}
      </fieldset>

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
        <p className="text-sm font-medium text-red-300" role="alert">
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
          className="min-h-11 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
        >
          {OUTDOOR_WINDOWS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      {touched.outdoor_window && errors.outdoor_window && (
        <p className="text-sm font-medium text-red-300" role="alert">
          {errors.outdoor_window}
        </p>
      )}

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
          className="min-h-11 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30"
        >
          {COOKING_FUELS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      {touched.cooking_fuel && errors.cooking_fuel && (
        <p className="text-sm font-medium text-red-300" role="alert">
          {errors.cooking_fuel}
        </p>
      )}

      <fieldset className="space-y-3 rounded-3xl border border-white/10 bg-white/5 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-200">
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

      <button
        type="submit"
        className="min-h-11 w-full rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-950/30 transition hover:-translate-y-0.5 hover:shadow-sky-500/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={!canSubmit}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? 'Analyzing air quality...' : 'Analyze my air quality'}
      </button>
    </form>
  )
}