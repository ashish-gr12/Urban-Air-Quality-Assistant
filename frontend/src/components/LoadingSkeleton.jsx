import React from 'react'

export default function LoadingSkeleton() {
  return (
    <section aria-live="polite" className="space-y-5" aria-label="Loading analysis">
      <div className="glass-panel fade-up rounded-[2rem] p-6 sm:p-8">
        <div className="h-4 w-32 rounded-full shimmer" />
        <div className="mt-4 h-10 w-48 rounded-2xl shimmer" />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 rounded-2xl shimmer" />
          ))}
        </div>
      </div>
      <div className="glass-panel fade-up rounded-[2rem] p-6 sm:p-8">
        <div className="h-5 w-40 rounded-full shimmer" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-4 rounded-full shimmer" />
          ))}
        </div>
      </div>
    </section>
  )
}