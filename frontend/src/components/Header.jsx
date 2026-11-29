import React from 'react'

export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-lg font-bold text-white">
            A
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
              Winter smog assistant
            </p>
            <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">
              Urban Air Quality
            </h1>
          </div>
        </div>
        <p className="hidden max-w-xs text-right text-sm text-slate-600 sm:block">
          Live Indian air quality, personalized for your day.
        </p>
      </div>
    </header>
  )
}