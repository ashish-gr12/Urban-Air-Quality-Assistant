import React from 'react'
import { useAnalysis } from './hooks/useAnalysis.js'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import IntakeForm from './components/IntakeForm.jsx'

export default function AppShell() {
  const { status, data, error, submit } = useAnalysis()

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <section className="mb-8 rounded-3xl bg-gradient-to-br from-sky-700 to-sky-500 px-6 py-10 text-white shadow-lg sm:px-10">
          <p className="text-sm font-medium text-sky-100">Quick intake</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Check today's smog risk in under 30 seconds.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-sky-50">
            Tap a preset or enter your location and lifestyle. The API returns live AQI guidance.
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <IntakeForm onSubmit={submit} isSubmitting={status === 'loading'} />

          <aside className="space-y-4" aria-live="polite">
            {status === 'loading' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-900">Analyzing air quality...</p>
                <p className="mt-2 text-sm text-slate-600">
                  Fetching live AQI and generating smog-safe advice.
                </p>
              </section>
            )}

            {status === 'error' && (
              <section
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900 shadow-sm"
              >
                <p className="text-sm font-semibold">Analysis failed</p>
                <p className="mt-2 text-sm leading-6">{error?.message || 'Unknown error'}</p>
              </section>
            )}

            {status === 'success' && data && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
                  Analysis received
                </p>
                <h3 className="mt-2 text-lg font-semibold text-slate-950">
                  {data.location.city}
                </h3>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">NAQI</dt>
                    <dd className="font-semibold text-slate-900">
                      {data.aqi_report.naqi} ({data.aqi_report.category})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">PM2.5</dt>
                    <dd className="font-semibold text-slate-900">{data.aqi_report.pm25} ug/m3</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Provider</dt>
                    <dd className="font-semibold text-slate-900">{data.llm_provider}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-sm leading-6 text-slate-700">
                  {data.recommendations.summary}
                </p>
              </section>
            )}
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  )
}
