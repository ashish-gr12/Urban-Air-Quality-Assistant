import React from 'react'
import { useCountUp } from '../lib/motion.js'
import { aqiCategoryTone, formatObservedAt } from '../lib/format.js'

export default function AqiBanner({ data }) {
  const { location, aqi_report: aqi, meta } = data
  const tone = aqiCategoryTone(aqi.category)
  const animatedNaqi = useCountUp(aqi.naqi)

  return (
    <section
      aria-labelledby="aqi-heading"
      className="glass-panel fade-up overflow-hidden rounded-[2rem]"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-300">
            Live air quality
          </p>
          <h2 id="aqi-heading" className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {location.city}
          </h2>
          <p className="text-sm text-slate-300">
            {location.lat.toFixed(4)}, {location.lon.toFixed(4)}
          </p>
        </div>

        <div
          className={`relative flex min-w-44 flex-col items-center rounded-3xl px-8 py-6 text-center shadow-2xl ${tone.badge}`}
          aria-label={`NAQI ${aqi.naqi}, ${tone.label}`}
        >
          <span className="text-6xl font-bold leading-none tracking-tight">{animatedNaqi}</span>
          <span className="mt-2 text-sm font-semibold uppercase tracking-[0.18em]">
            {aqi.category}
          </span>
        </div>
      </div>

      <dl className="grid gap-3 border-t border-white/10 bg-slate-950/35 px-6 py-5 text-sm sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        {[
          ['PM2.5', `${aqi.pm25} ug/m3`],
          ['Station', aqi.station],
          ['Observed', formatObservedAt(aqi.timestamp)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="font-medium text-slate-400">{label}</dt>
            <dd className="mt-1 font-semibold text-white">{value}</dd>
          </div>
        ))}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <dt className="font-medium text-slate-400">Source</dt>
          <dd className="mt-1 font-semibold text-white">
            <a
              href={aqi.source_url}
              target="_blank"
              rel="noreferrer"
              className="text-sky-300 underline decoration-sky-500/40 underline-offset-4 transition hover:text-sky-200"
            >
              {aqi.source}
            </a>
          </dd>
        </div>
      </dl>

      {meta.fallback_used && (
        <p
          role="status"
          className="border-t border-amber-400/20 bg-amber-500/10 px-6 py-3 text-sm text-amber-100 sm:px-8"
        >
          Air-quality data came from a fallback provider.
        </p>
      )}
    </section>
  )
}