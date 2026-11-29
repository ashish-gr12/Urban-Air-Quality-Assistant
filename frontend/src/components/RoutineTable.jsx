import React from 'react'

const SLOT_ORDER = ['Morning', 'Midday', 'Evening']

export default function RoutineTable({ routinePlanner }) {
  const slots = Array.isArray(routinePlanner) ? routinePlanner : []
  const orderedSlots = SLOT_ORDER.map((slot) =>
    slots.find((item) => item.time_of_day === slot),
  ).filter(Boolean)

  if (orderedSlots.length === 0) {
    return (
      <section
        aria-labelledby="routine-heading"
        className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-sm"
      >
        <h3 id="routine-heading" className="text-lg font-semibold text-white">
          Daily routine swaps
        </h3>
        <p role="status" className="mt-2 text-sm text-slate-300">
          No routine swaps are available for this analysis.
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="routine-heading" className="space-y-3">
      <div className="space-y-1">
        <h3 id="routine-heading" className="text-lg font-semibold text-white">
          Daily routine swaps
        </h3>
        <p className="text-sm text-slate-300">
          Replace higher-exposure routines with these smog-safe alternatives.
        </p>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Daily routine swaps"
        className="overflow-x-auto rounded-3xl border border-white/10 bg-white/5 shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        <table className="min-w-[720px] w-full border-collapse text-sm">
          <caption className="sr-only">
            Morning, midday, and evening routine swaps with reasons
          </caption>
          <thead className="bg-white/10 text-left text-slate-200">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Time
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Current routine
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Smog-safe swap
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Why
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {orderedSlots.map((slot) => (
              <tr
                key={slot.time_of_day}
                className="align-top transition hover:bg-white/5"
              >
                <th scope="row" className="px-4 py-4 text-left font-semibold text-white">
                  {slot.time_of_day}
                </th>
                <td className="px-4 py-4 leading-6 text-slate-300">{slot.original}</td>
                <td className="px-4 py-4 leading-6 text-slate-300">{slot.swap}</td>
                <td className="px-4 py-4 leading-6 text-slate-300">{slot.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}