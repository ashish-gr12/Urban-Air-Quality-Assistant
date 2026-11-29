import React from 'react'
export default function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-slate-200">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
      {error && (
        <p className="text-sm font-medium text-red-300" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
