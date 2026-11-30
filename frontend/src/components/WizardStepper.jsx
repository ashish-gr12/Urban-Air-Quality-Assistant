import React from 'react'

export default function WizardStepper({ steps, currentStep }) {
  return (
    <nav aria-label="Form steps">
      <ol className="grid gap-2 sm:grid-cols-3">
        {steps.map((label, index) => {
          const stepNumber = index + 1
          const active = currentStep === stepNumber
          return (
            <li
              key={label}
              aria-current={active ? 'step' : undefined}
              className={`rounded-lg border px-3 py-2 text-sm ${
                active
                  ? 'border-blue-600 bg-blue-50 font-semibold text-blue-900'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              Step {stepNumber}: {label}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
