import React from 'react'

export default function Toggle({ id, label, checked, onChange, disabled, description }) {
  const trackClassName = checked
    ? 'border-blue-600 bg-blue-600'
    : 'border-slate-300 bg-slate-200'
  const knobClassName = checked ? 'translate-x-5' : 'translate-x-0'

  return (
    <label
      htmlFor={id}
      className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
        role="switch"
        aria-checked={checked}
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 peer-focus-visible:ring-offset-2 ${trackClassName}`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-out ${knobClassName}`}
        />
      </span>
      <span className="space-y-1">
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
    </label>
  )
}