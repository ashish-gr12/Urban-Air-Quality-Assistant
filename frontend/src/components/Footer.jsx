import React from 'react'

export default function Footer() {
  return (
    <footer className="relative z-10 mt-auto border-t border-white/10 bg-slate-950/60 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Non-medical guidance for winter smog exposure.</p>
        <p>API: {import.meta.env.VITE_API_URL || 'http://localhost:8000'}</p>
      </div>
    </footer>
  )
}