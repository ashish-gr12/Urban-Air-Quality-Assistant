import React, { useEffect, useRef, useState } from 'react'

const STEP_STORAGE_KEY = 'urban-air:intake-step'
const VALUES_STORAGE_KEY = 'urban-air:intake-values'

function readStoredStep() {
  try {
    const value = Number(window.localStorage.getItem(STEP_STORAGE_KEY))
    return Number.isInteger(value) && value >= 1 && value <= 3 ? value : 1
  } catch {
    return 1
  }
}

function readStoredValues() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(VALUES_STORAGE_KEY) || 'null')
    return parsed && typeof parsed === 'object'
      ? { ...defaultValues, ...parsed }
      : defaultValues
  } catch {
    return defaultValues
  }
}
import { searchLocations } from '../api/client.js'
import {
  defaultValues,
  toPayload,
  validateIntake,
  validateLocation,
} from '../lib/validation.js'
import StepIndoorReview from './StepIndoorReview.jsx'
import StepLifestyle from './StepLifestyle.jsx'
import StepLocation from './StepLocation.jsx'
import WizardStepper from './WizardStepper.jsx'

const STEP_LABELS = ['Location', 'Lifestyle & Exposure', 'Indoor Setup & Submit']

export default function IntakeForm({ onSubmit, isSubmitting }) {
  const [step, setStep] = useState(readStoredStep)
  const [values, setValues] = useState(readStoredValues)
  const [lastSubmittedValues, setLastSubmittedValues] = useState(null)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [presetMessage, setPresetMessage] = useState('')
  const stepHeadingRef = useRef(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(STEP_STORAGE_KEY, String(step))
    } catch {
      // Ignore storage failures; the form still works in-memory.
    }
  }, [step])

  useEffect(() => {
    try {
      window.localStorage.setItem(VALUES_STORAGE_KEY, JSON.stringify(values))
    } catch {
      // Ignore storage failures; the form still works in-memory.
    }
  }, [values])

  useEffect(() => {
    stepHeadingRef.current?.focus()
  }, [step])

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function touch(field) {
    setTouched((current) => ({ ...current, [field]: true }))
  }

  function applyLocation({ city, lat, lon }) {
    setValues((current) => ({ ...current, city, lat, lon }))
    setErrors({})
    setTouched((current) => ({ ...current, city: true, lat: true, lon: true }))
  }

  function applyPreset(preset) {
    setValues(preset)
    setErrors({})
    setTouched({})
    setPresetMessage(`${preset.city} preset applied. Review the summary and submit.`)
    setStep(3)
    setLastSubmittedValues(JSON.stringify(preset))
    onSubmit(toPayload(preset))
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
        // Keep the existing validation error in that case.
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
    setLastSubmittedValues(JSON.stringify(nextValues))
    onSubmit(toPayload(nextValues))
  }

  const locationValidation = validateLocation(values)
  const canAdvance = locationValidation.isValid
  const fullValidation = validateIntake(values)
  const isDirty = lastSubmittedValues !== JSON.stringify(values)
  const canSubmit = fullValidation.isValid && !isSubmitting && isDirty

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

      <WizardStepper steps={STEP_LABELS} currentStep={step} />

      {presetMessage && (
        <p
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          role="status"
        >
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
          <StepLocation
            values={values}
            errors={errors}
            touched={touched}
            isSubmitting={isSubmitting}
            onFieldChange={updateField}
            onTouch={touch}
            onApplyLocation={applyLocation}
            onPreset={applyPreset}
          />
        )}

        {step === 2 && (
          <StepLifestyle
            values={values}
            errors={errors}
            touched={touched}
            isSubmitting={isSubmitting}
            onFieldChange={updateField}
            onTouch={touch}
          />
        )}

        {step === 3 && (
          <StepIndoorReview
            values={values}
            errors={errors}
            touched={touched}
            isSubmitting={isSubmitting}
            onFieldChange={updateField}
            onTouch={touch}
          />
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
