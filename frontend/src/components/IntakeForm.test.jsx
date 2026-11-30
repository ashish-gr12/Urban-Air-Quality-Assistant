import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import IntakeForm from './IntakeForm.jsx'

const mockAnalyze = vi.fn()
const mockSearchLocations = vi.fn()

vi.mock('../api/client.js', () => ({
  analyzeAirQuality: (...args) => mockAnalyze(...args),
  searchLocations: (...args) => mockSearchLocations(...args),
}))

describe('IntakeForm wizard', () => {
  beforeEach(() => {
    mockAnalyze.mockReset()
    mockSearchLocations.mockReset()
    mockAnalyze.mockResolvedValue({
      location: { city: 'Pune' },
      aqi_report: { naqi: 100, category: 'Moderate', pm25: 45 },
      llm_provider: 'groq',
      recommendations: { summary: 'ok' },
    })
  })

  it('blocks Step 1 until location is valid', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    const nextButton = screen.getByRole('button', { name: /next/i })
    expect(nextButton).toBeDisabled()

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Pune')
    await user.type(screen.getByLabelText(/latitude/i), '18.5204')
    await user.type(screen.getByLabelText(/longitude/i), '73.8567')

    expect(nextButton).toBeEnabled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('navigates back and forth without losing values', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Pune')
    await user.type(screen.getByLabelText(/latitude/i), '18.5204')
    await user.type(screen.getByLabelText(/longitude/i), '73.8567')
    await user.click(screen.getByRole('button', { name: /next/i }))

    expect(screen.getByRole('heading', { name: /step 2 of 3/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /back/i }))

    expect(screen.getByRole('heading', { name: /step 1 of 3/i })).toBeInTheDocument()
    expect(screen.getByDisplayValue('18.5204')).toBeInTheDocument()
    expect(screen.getByDisplayValue('73.8567')).toBeInTheDocument()
  })

  it('shows Step 1 validation errors on submit attempt', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.clear(screen.getByRole('combobox', { name: /city/i }))
    fireEvent.submit(screen.getByRole('form'))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText(/city is required/i)).toBeInTheDocument()
  })

  it('populates all fields and submits when a preset is clicked', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.click(screen.getByRole('button', { name: /pune commuter/i }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        city: 'Pune',
        lat: 18.5204,
        lon: 73.8567,
        persona: 'daily_commuter',
        has_purifier: false,
        cooking_fuel: 'lpg',
        cross_ventilation: true,
        sensitive_group: false,
        outdoor_window: 'morning',
      })
    })

    expect(screen.getByRole('heading', { name: /step 3 of 3/i })).toBeInTheDocument()
    expect(screen.getByText(/pune preset applied/i)).toBeInTheDocument()
  })

  it('submits the final payload after completing all steps', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Mumbai')
    await user.type(screen.getByLabelText(/latitude/i), '19.076')
    await user.type(screen.getByLabelText(/longitude/i), '72.8777')
    await user.click(screen.getByRole('button', { name: /next/i }))
    await user.click(screen.getByRole('button', { name: /next/i }))
    await user.click(screen.getByRole('button', { name: /analyze smog & build plan/i }))

    expect(onSubmit).toHaveBeenCalledWith({
      city: 'Mumbai',
      lat: 19.076,
      lon: 72.8777,
      persona: 'daily_commuter',
      has_purifier: false,
      cooking_fuel: 'lpg',
      cross_ventilation: false,
      sensitive_group: false,
      outdoor_window: 'morning',
    })
  })

  it('auto-resolves coordinates from the city when submitting without them', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    mockSearchLocations.mockResolvedValue([
      { label: 'Delhi, India', city: 'Delhi', state: 'Delhi', lat: 28.6139, lon: 77.209 },
    ])

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Delhi')
    fireEvent.submit(screen.getByRole('form'))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        city: 'Delhi',
        lat: 28.6139,
        lon: 77.209,
        persona: 'daily_commuter',
        has_purifier: false,
        cooking_fuel: 'lpg',
        cross_ventilation: false,
        sensitive_group: false,
        outdoor_window: 'morning',
      })
    })
  })

  it('searches locations and fills coordinates from a suggestion', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    mockSearchLocations.mockResolvedValue([
      { label: 'Delhi, New Delhi, Delhi, India', city: 'Delhi', state: 'Delhi', district: 'New Delhi', lat: 28.6139, lon: 77.209 },
    ])

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.type(screen.getByRole('combobox', { name: /city/i }), 'Del')

    await waitFor(() => {
      expect(mockSearchLocations).toHaveBeenCalledWith('Del', expect.any(Object))
    })
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /delhi/i })).toBeInTheDocument()
    })

    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('combobox', { name: /city/i })).toHaveValue('Delhi'))
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByDisplayValue('28.6139')).toBeInTheDocument())
    await waitFor(() => expect(screen.getByDisplayValue('77.209')).toBeInTheDocument())
  })
})




