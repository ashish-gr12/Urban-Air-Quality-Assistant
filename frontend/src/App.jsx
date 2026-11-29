import React from 'react'
import { useAnalysis } from './hooks/useAnalysis.js'
import AnalysisResult from './components/AnalysisResult.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import IntakeForm from './components/IntakeForm.jsx'

export default function AppShell() {
  const { status, data, error, submit } = useAnalysis()

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <section className="mb-8 rounded-3xl bg-gradient-to-br from-sky-700 to-sky-500 px-6 py-10 text-white shadow-lg sm:px-10">
          <p className="text-sm font-medium text-sky-100">Quick intake and live advice</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Check today's smog risk and get personalized guidance.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-sky-50">
            Tap a preset or enter your location. Results appear below with AQI, provider, and advice.
          </p>
        </section>

        <div className="space-y-6">
          <IntakeForm onSubmit={submit} isSubmitting={status === 'loading'} />

          {status === 'loading' && (
            <section
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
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

          {status === 'success' && data && <AnalysisResult data={data} />}
        </div>
      </main>
      <Footer />
    </div>
  )
}
