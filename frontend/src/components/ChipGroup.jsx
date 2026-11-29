import React from 'react'
export default function ChipGroup({ legend, name, options, value, onChange, disabled }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-slate-800">{legend}</legend>
      <div role="radiogroup" aria-label={legend} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = value === option.value
          return (
            <label key={option.value} className="cursor-pointer">
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(option.value)}
                className="peer sr-only"
              />
              <span
                className={[
                  'inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-medium transition',
                  'focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2',
                  checked
                    ? 'border-sky-700 bg-sky-700 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50',
                  disabled ? 'cursor-not-allowed opacity-60' : '',
                ].join(' ')}
              >
                {option.label}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
