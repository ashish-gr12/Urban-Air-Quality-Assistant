import React from 'react'
import RoutineTable from './RoutineTable.jsx'

export default function AdvicePanel({ data }) {
  const { recommendations } = data

  return (
    <section
      aria-labelledby="advice-heading"
      className="glass-panel fade-up space-y-7 rounded-[2rem] p-6 sm:p-8"
    >
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-300">
          Personalized advice
        </p>
        <h2 id="advice-heading" className="text-3xl font-semibold tracking-tight text-white">
          Smog-safe guidance
        </h2>
        <p className="max-w-3xl text-base leading-7 text-slate-200">
          {recommendations.summary}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="outdoor-heading"
          className="rounded-3xl border border-white/10 bg-white/5 p-5"
        >
          <h3 id="outdoor-heading" className="text-lg font-semibold text-white">
            Outdoor recommendations
          </h3>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-200">
            {recommendations.outdoor_recommendations.map((item) => (
              <li key={item} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.65)]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="indoor-heading"
          className="rounded-3xl border border-white/10 bg-white/5 p-5"
        >
          <h3 id="indoor-heading" className="text-lg font-semibold text-white">
            Indoor hacks
          </h3>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-200">
            {recommendations.indoor_hacks.map((item) => (
              <li key={item} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-2 h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.65)]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <RoutineTable routinePlanner={recommendations.routine_planner} />

      <section aria-labelledby="impact-heading" className="space-y-3">
        <h3 id="impact-heading" className="text-lg font-semibold text-white">
          Why these help
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {recommendations.impact_justifications.map((item) => (
            <article
              key={item.recommendation}
              className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:-translate-y-0.5 hover:bg-white/10"
            >
              <h4 className="font-semibold text-white">{item.recommendation}</h4>
              <p className="mt-2 text-sm leading-6 text-slate-300">{item.why}</p>
            </article>
          ))}
        </div>
      </section>
    </section>
  )
}