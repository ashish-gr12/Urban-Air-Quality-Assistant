import React from 'react'
import RoutineTable from './RoutineTable.jsx'

export default function AdvicePanel({ data }) {
  const { recommendations } = data

  return (
    <section
      aria-labelledby="advice-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Personalized advice
        </p>
        <h2 id="advice-heading" className="text-2xl font-semibold text-slate-950">
          Smog-safe guidance
        </h2>
        <p className="text-base leading-7 text-slate-700">{recommendations.summary}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="outdoor-heading" className="space-y-3">
          <h3 id="outdoor-heading" className="text-lg font-semibold text-slate-950">
            Outdoor recommendations
          </h3>
          <ul className="space-y-2 text-sm leading-6 text-slate-700">
            {recommendations.outdoor_recommendations.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="indoor-heading" className="space-y-3">
          <h3 id="indoor-heading" className="text-lg font-semibold text-slate-950">
            Indoor hacks
          </h3>
          <ul className="space-y-2 text-sm leading-6 text-slate-700">
            {recommendations.indoor_hacks.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 rounded-full bg-green-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <RoutineTable routinePlanner={recommendations.routine_planner} />

      <section aria-labelledby="impact-heading" className="space-y-3">
        <h3 id="impact-heading" className="text-lg font-semibold text-slate-950">
          Why these help
        </h3>
        <div className="space-y-3">
          {recommendations.impact_justifications.map((item) => (
            <article key={item.recommendation} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="font-semibold text-slate-900">{item.recommendation}</h4>
              <p className="mt-1 text-sm leading-6 text-slate-700">{item.why}</p>
            </article>
          ))}
        </div>
      </section>
    </section>
  )
}