import React from 'react'

export default function ErrorState({ message, onRetry }) {
  return (
    <section
      role="alert"
      className="rounded-3xl border border-red-400/30 bg-red-950/40 p-6 text-red-100 shadow-xl shadow-red-950/20"
    >
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-300">
        Analysis failed
      </p>
      <p className="mt-2 text-base leading-7">{message || 'Unknown error'}</p>
      {onRetry && (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-2xl border border-red-300/30 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
          onClick={onRetry}
        >
          Try again
        </button>
      )}
    </section>
  )
}