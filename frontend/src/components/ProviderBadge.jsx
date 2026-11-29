import React from 'react'

const PROVIDER_LABELS = {
  groq: 'Groq',
  openrouter: 'OpenRouter',
  'rule-based': 'Rule-based safety net',
}

export default function ProviderBadge({ data }) {
  const { llm_provider: provider, meta } = data
  const label = PROVIDER_LABELS[provider] || provider
  const usedFallback = provider === 'rule-based' || Boolean(meta.llm_fallback_used)

  return (
    <section
      aria-labelledby="provider-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
            Advice source
          </p>
          <h3 id="provider-heading" className="mt-1 text-lg font-semibold text-slate-950">
            {label}
          </h3>
        </div>
        {usedFallback && (
          <p
            role="status"
            className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900"
          >
            {provider === 'rule-based'
              ? 'All AI providers were unavailable; deterministic advice was used.'
              : 'Primary AI was unavailable; fallback advice was used.'}
          </p>
        )}
      </div>

      {meta.llm_failure_reason && (
        <p className="mt-3 text-sm text-slate-600">
          Last failure: {meta.llm_failure_reason}
        </p>
      )}

      {Array.isArray(meta.llm_attempts) && meta.llm_attempts.length > 0 && (
        <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium text-slate-800">
            Provider attempts
          </summary>
          <ul className="mt-3 space-y-1 text-slate-700">
            {meta.llm_attempts.map((attempt) => (
              <li key={`${attempt.provider}-${attempt.status}`}>
                {attempt.provider}: {attempt.status}
                {attempt.detail ? ` (${attempt.detail})` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}