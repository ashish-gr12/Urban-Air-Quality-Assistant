import React from 'react'

export default function Field({ label, htmlFor, hint, error, children }) {
  const hintId = hint && !error ? `${htmlFor}-hint` : undefined
  const errorId = error ? `${htmlFor}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  const control = React.isValidElement(children)
    ? React.cloneElement(children, {
        'aria-describedby':
          [children.props['aria-describedby'], describedBy].filter(Boolean).join(' ') ||
          undefined,
        'aria-invalid': error ? true : undefined,
      })
    : children

  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-slate-800">
        {label}
      </label>
      {control}
      {hintId && <p id={hintId} className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={errorId} className="text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
