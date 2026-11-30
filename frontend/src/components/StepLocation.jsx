import React, { useState } from 'react'
import { PRESETS } from '../lib/validation.js'
import Field from './Field.jsx'
import LocationCombobox from './LocationCombobox.jsx'

export default function StepLocation({
  values,
  errors,
  touched,
  isSubmitting,
  onFieldChange,
  onTouch,
  onApplyLocation,
  onPreset,
}) {
  const [geoStatus, setGeoStatus] = useState('idle')
  const [geoError, setGeoError] = useState('')

  function useLocation() {
    setGeoError('')
    if (!navigator.geolocation) {
      setGeoStatus('error')
      setGeoError('Geolocation is not supported by this browser.')
      return
    }

    setGeoStatus('loading')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onApplyLocation({
          city: values.city.trim() ? values.city : 'Current location',
          lat: position.coords.latitude.toFixed(4),
          lon: position.coords.longitude.toFixed(4),
        })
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3" aria-label="Quick demo presets">
        <button
          type="button"
          className="min-h-11 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
          disabled={isSubmitting}
          onClick={() => onPreset(PRESETS.puneCommuter)}
        >
          Pune Commuter
        </button>
        <button
          type="button"
          className="min-h-11 rounded-lg border border-red-200 bg-red-50 px-5 py-2 text-sm font-semibold text-red-900 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
          disabled={isSubmitting}
          onClick={() => onPreset(PRESETS.delhiFamily)}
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
            onFieldChange('city', value)
            onTouch('city')
          }}
          onSelect={(suggestion) =>
            onApplyLocation({
              city: suggestion.city || suggestion.name,
              lat: String(suggestion.lat),
              lon: String(suggestion.lon),
            })
          }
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
            onBlur={() => onTouch('lat')}
            onChange={(event) => onFieldChange('lat', event.target.value)}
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
            onBlur={() => onTouch('lon')}
            onChange={(event) => onFieldChange('lon', event.target.value)}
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
  )
}
