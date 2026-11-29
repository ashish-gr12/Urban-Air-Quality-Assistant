import React from 'react'

export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-lg font-bold text-white shadow-lg shadow-sky-900/40">
            A
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-300">
              Winter smog assistant
            </p>
            <h1 className="text-lg font-semibold tracking-tight text-white sm:text-xl">
              Urban Air Quality
            </h1>
          </div>
        </div>
        <p className="hidden max-w-xs text-right text-sm text-slate-300 sm:block">
          Live Indian air quality, personalized for your day.
        </p>
      </div>
    </header>
  )
}