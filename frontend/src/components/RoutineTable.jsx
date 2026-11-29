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
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3 id="routine-heading" className="text-lg font-semibold text-slate-950">
          Daily routine swaps
        </h3>
        <p role="status" className="mt-2 text-sm text-slate-600">
          No routine swaps are available for this analysis.
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="routine-heading" className="space-y-3">
      <div className="space-y-1">
        <h3 id="routine-heading" className="text-lg font-semibold text-slate-950">
          Daily routine swaps
        </h3>
        <p className="text-sm text-slate-600">
          Replace higher-exposure routines with these smog-safe alternatives.
        </p>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Daily routine swaps"
        className="overflow-x-auto rounded-2xl border border-slate-200 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <table className="min-w-[640px] w-full border-collapse text-sm">
          <caption className="sr-only">
            Morning, midday, and evening routine swaps with reasons
          </caption>
          <thead className="bg-slate-100 text-left text-slate-700">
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
          <tbody className="divide-y divide-slate-200">
            {orderedSlots.map((slot) => (
              <tr key={slot.time_of_day} className="align-top hover:bg-slate-50">
                <th scope="row" className="px-4 py-3 text-left font-semibold text-slate-900">
                  {slot.time_of_day}
                </th>
                <td className="px-4 py-3 leading-6 text-slate-700">{slot.original}</td>
                <td className="px-4 py-3 leading-6 text-slate-700">{slot.swap}</td>
                <td className="px-4 py-3 leading-6 text-slate-700">{slot.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}