import React from 'react'
export default function Toggle({ id, label, checked, onChange, disabled, description }) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 transition hover:bg-white/10"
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
          'mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-white/15 bg-white/10 p-0.5 transition',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-sky-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-slate-950',
          'peer-checked:border-sky-400 peer-checked:bg-sky-500',
          disabled ? 'opacity-60' : '',
        ].join(' ')}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
      <span className="space-y-1">
        <span className="block text-sm font-semibold text-white">{label}</span>
        {description && <span className="block text-xs text-slate-400">{description}</span>}
      </span>
    </label>
  )
}
