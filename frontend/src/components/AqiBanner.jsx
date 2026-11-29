import React from 'react'
import { aqiCategoryTone, formatObservedAt } from '../lib/format.js'

export default function AqiBanner({ data }) {
  const { location, aqi_report: aqi, meta } = data
  const tone = aqiCategoryTone(aqi.category)

  return (
    <section
      aria-labelledby="aqi-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Live air quality
          </p>
          <h2 id="aqi-heading" className="text-3xl font-semibold tracking-tight text-slate-950">
            {location.city}
          </h2>
          <p className="text-sm text-slate-600">
            {location.lat.toFixed(4)}, {location.lon.toFixed(4)}
          </p>
        </div>

        <div
          className={`flex min-w-40 flex-col items-center rounded-xl px-6 py-4 text-center ${tone.badge}`}
          aria-label={`NAQI ${aqi.naqi}, ${tone.label}`}
        >
          <span className="text-5xl font-bold leading-none">{aqi.naqi}</span>
          <span className="mt-2 text-sm font-semibold">{aqi.category}</span>
        </div>
      </div>

      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <dt className="font-medium text-slate-500">PM2.5</dt>
          <dd className="mt-1 font-semibold text-slate-900">{aqi.pm25} ug/m3</dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <dt className="font-medium text-slate-500">Station</dt>
          <dd className="mt-1 font-semibold text-slate-900">{aqi.station}</dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <dt className="font-medium text-slate-500">Observed</dt>
          <dd className="mt-1 font-semibold text-slate-900">{formatObservedAt(aqi.timestamp)}</dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <dt className="font-medium text-slate-500">Source</dt>
          <dd className="mt-1 font-semibold text-slate-900">
            <a
              href={aqi.source_url}
              target="_blank"
              rel="noreferrer"
              className="text-blue-700 underline hover:text-blue-900"
            >
              {aqi.source}
            </a>
          </dd>
        </div>
      </dl>

      {meta.fallback_used && (
        <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Air-quality data came from a fallback provider.
        </p>
      )}
    </section>
  )
}