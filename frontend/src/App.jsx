import React from 'react'
import { useAnalysis } from './hooks/useAnalysis.js'
import AnalysisResult from './components/AnalysisResult.jsx'
import ErrorState from './components/ErrorState.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import IntakeForm from './components/IntakeForm.jsx'
import LoadingSkeleton from './components/LoadingSkeleton.jsx'

export default function AppShell() {
  const { status, data, error, submit } = useAnalysis()

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
      >
        <section className="mb-8 rounded-2xl border border-blue-100 bg-blue-50 px-6 py-10 shadow-sm sm:px-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            Quick intake and live advice
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Check today's smog risk and get personalized guidance.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
            Tap a preset or enter your location. Results appear below with AQI, provider, and advice.
          </p>
        </section>

        <div className="space-y-6">
          <IntakeForm onSubmit={submit} isSubmitting={status === 'loading'} />

          {status === 'loading' && <LoadingSkeleton />}

          {status === 'error' && (
            <ErrorState message={error?.message || 'Unknown error'} />
          )}

          {status === 'success' && data && <AnalysisResult data={data} />}
        </div>
      </main>
      <Footer />
    </div>
  )
}