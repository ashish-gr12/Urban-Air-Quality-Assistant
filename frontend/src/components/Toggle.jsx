import React from 'react'

export default function Toggle({ id, label, checked, onChange, disabled, description }) {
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
        className={[
          'mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-slate-300 bg-slate-200 p-0.5 transition-colors',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 peer-focus-visible:ring-offset-2',
          'peer-checked:border-blue-600 peer-checked:bg-blue-600',
          disabled ? 'opacity-60' : '',
        ].join(' ')}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
      <span className="space-y-1">
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
    </label>
  )
}