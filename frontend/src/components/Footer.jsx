import React from 'react'
import { getApiBaseUrl } from '../api/client.js'

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Non-medical guidance for winter smog exposure.</p>
        <p>API: {getApiBaseUrl()}</p>
      </div>
    </footer>
  )
}
