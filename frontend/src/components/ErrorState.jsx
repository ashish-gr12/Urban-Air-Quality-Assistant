import React from 'react'

export default function ErrorState({ message, onRetry }) {
  return (
    <section
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900 shadow-sm"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-red-700">
        Analysis failed
      </p>
      <p className="mt-2 text-base leading-7">{message || 'Unknown error'}</p>
      {onRetry && (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-900 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          onClick={onRetry}
        >
          Try again
        </button>
      )}
    </section>
  )
}