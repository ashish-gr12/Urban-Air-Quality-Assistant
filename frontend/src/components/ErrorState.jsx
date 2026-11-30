import React from 'react'

export default function ErrorState({ message }) {
  return (
    <section
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900 shadow-sm"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-red-700">
        Analysis failed
      </p>
      <p className="mt-2 text-base leading-7">{message || 'Unknown error'}</p>
    </section>
  )
}