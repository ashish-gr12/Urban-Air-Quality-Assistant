import React, { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.jsx'
import AnalysisResult from '../components/AnalysisResult.jsx'
import Field from '../components/Field.jsx'
import IntakeForm from '../components/IntakeForm.jsx'
import LocationCombobox from '../components/LocationCombobox.jsx'

const { mockSearchLocations } = vi.hoisted(() => ({
  mockSearchLocations: vi.fn(),
}))

vi.mock('../api/client.js', () => ({
  searchLocations: (...args) => mockSearchLocations(...args),
  analyzeAirQuality: vi.fn(),
  getApiBaseUrl: () => 'http://localhost:8000',
  ApiError: class ApiError extends Error {},
}))

vi.mock('../hooks/useAnalysis.js', () => ({
  useAnalysis: () => ({
    status: 'idle',
    data: null,
    error: null,
    submit: vi.fn(),
  }),
}))

const AXE_OPTIONS = {
  runOnly: {
    type: 'tag',
    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'],
  },
  rules: {
    'color-contrast': { enabled: false },
  },
}

const suggestions = [
  {
    label: 'Delhi, New Delhi, Delhi, India',
    city: 'Delhi',
    state: 'Delhi',
    lat: 28.6139,
    lon: 77.209,
  },
]

const analysisData = {
  location: { city: 'Delhi', lat: 28.6139, lon: 77.209 },
  aqi_report: {
    pm25: 135.6,
    naqi: 312,
    category: 'Very Poor',
    station: 'Anand Vihar, Delhi - DPCC',
    timestamp: '2026-11-29T06:00:00Z',
    source: 'OpenAQ v3',
    source_url: 'https://explore.openaq.org/locations/8118',
  },
  recommendations: {
    summary: 'Limit outdoor exposure today.',
    outdoor_recommendations: ['Wear an N95 outdoors.'],
    indoor_hacks: ['Keep windows closed.'],
    routine_planner: [
      { time_of_day: 'Morning', original: 'Walk', swap: 'Indoor workout', reason: 'PM2.5' },
      { time_of_day: 'Midday', original: 'Lunch outside', swap: 'Lunch indoors', reason: 'PM2.5' },
      { time_of_day: 'Evening', original: 'Evening walk', swap: 'Skip', reason: 'PM2.5' },
    ],
    impact_justifications: [{ recommendation: 'N95', why: 'Filters PM2.5.' }],
  },
  llm_provider: 'rule-based',
  meta: {
    fallback_used: false,
    llm_fallback_used: true,
    llm_failure_reason: 'All LLM providers failed',
    llm_attempts: [{ provider: 'groq', status: 'failed', detail: 'HTTP 429' }],
  },
}

function ComboboxHarness() {
  const [value, setValue] = useState('')

  return (
    <Field label="City" htmlFor="city">
      <LocationCombobox
        id="city"
        value={value}
        onChange={setValue}
        onSelect={(suggestion) => setValue(suggestion.city)}
      />
    </Field>
  )
}

async function expectNoA11yViolations(container) {
  const results = await axe.run(container, AXE_OPTIONS)

  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => node.target),
    })),
  ).toEqual([])
}

describe('accessibility', () => {
  beforeEach(() => {
    mockSearchLocations.mockReset()
    mockSearchLocations.mockResolvedValue(suggestions)
  })

  it('exposes a working skip link and an accessible intake page', async () => {
    const { container } = render(<App />)

    const skipLink = screen.getByRole('link', { name: /skip to main content/i })
    expect(skipLink).toHaveAttribute('href', '#main-content')
    expect(container.firstElementChild.firstElementChild).toBe(skipLink)
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')

    skipLink.focus()
    expect(skipLink).toHaveFocus()

    await expectNoA11yViolations(container)
  })

  it('has no WCAG violations on the lifestyle step', async () => {
    const user = userEvent.setup()
    const { container } = render(<IntakeForm onSubmit={vi.fn()} isSubmitting={false} />)

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Delhi')
    await user.type(screen.getByLabelText(/latitude/i), '28.6139')
    await user.type(screen.getByLabelText(/longitude/i), '77.209')
    await user.click(screen.getByRole('button', { name: /next/i }))

    expect(screen.getByRole('heading', { name: /step 2 of 3/i })).toBeInTheDocument()
    await expectNoA11yViolations(container)
  })

  it('has no WCAG violations on the review step', async () => {
    const user = userEvent.setup()
    const { container } = render(<IntakeForm onSubmit={vi.fn()} isSubmitting={false} />)

    await user.click(screen.getByRole('button', { name: /pune commuter/i }))

    expect(screen.getByRole('heading', { name: /step 3 of 3/i })).toBeInTheDocument()
    await expectNoA11yViolations(container)
  })

  it('has no WCAG violations on analysis results', async () => {
    const { container } = render(<AnalysisResult data={analysisData} />)

    await expectNoA11yViolations(container)
  })

  it('has no WCAG violations with the location listbox open', async () => {
    const user = userEvent.setup()
    const { container } = render(<ComboboxHarness />)

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Del')
    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument()
    })

    await expectNoA11yViolations(container)
  })
})
