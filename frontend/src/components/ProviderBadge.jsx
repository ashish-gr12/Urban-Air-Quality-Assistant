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
      className="glass-panel fade-up rounded-3xl p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-300">
            Advice source
          </p>
          <h3 id="provider-heading" className="mt-1 text-2xl font-semibold text-white">
            {label}
          </h3>
        </div>
        {usedFallback && (
          <span
            role="status"
            className="inline-flex rounded-full border border-amber-300/30 bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-100"
          >
            {provider === 'rule-based'
              ? 'Deterministic safety-net advice'
              : 'Fallback advice used'}
          </span>
        )}
      </div>

      {meta.llm_failure_reason && (
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-300">
          Last failure: {meta.llm_failure_reason}
        </p>
      )}

      {Array.isArray(meta.llm_attempts) && meta.llm_attempts.length > 0 && (
        <details className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium text-sky-200">
            Provider attempts
          </summary>
          <ul className="mt-3 space-y-2 text-slate-300">
            {meta.llm_attempts.map((attempt) => (
              <li key={`${attempt.provider}-${attempt.status}`} className="flex items-center justify-between gap-3">
                <span>{attempt.provider}</span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                  {attempt.status}
                  {attempt.detail ? `: ${attempt.detail}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}