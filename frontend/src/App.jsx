import React from 'react'
import { useAnalysis } from './hooks/useAnalysis.js'
import AnalysisResult from './components/AnalysisResult.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import ErrorState from './components/ErrorState.jsx'
import IntakeForm from './components/IntakeForm.jsx'
import LoadingSkeleton from './components/LoadingSkeleton.jsx'

export default function AppShell() {
  const { status, data, error, submit } = useAnalysis()

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_34%),radial-gradient(circle_at_top_right,rgba(168,85,247,0.14),transparent_30%),radial-gradient(circle_at_bottom,rgba(16,185,129,0.10),transparent_34%)]" />
      <Header />
      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <section className="hero-mesh mb-8 rounded-[2rem] border border-white/10 px-6 py-12 shadow-2xl shadow-sky-950/40 sm:px-10">
          <div className="relative z-10 max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-sky-300">
              Premium air-quality dashboard
            </p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-6xl">
              Breathe smarter through winter smog.
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg">
              Enter your location and lifestyle, or tap a demo preset, for live AQI guidance and
              personalized smog-safe routines.
            </p>
          </div>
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