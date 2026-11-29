import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import IntakeForm from './IntakeForm.jsx'

const mockAnalyze = vi.fn()

vi.mock('../api/client.js', () => ({
  analyzeAirQuality: (...args) => mockAnalyze(...args),
}))

describe('IntakeForm', () => {
  beforeEach(() => {
    mockAnalyze.mockReset()
    mockAnalyze.mockResolvedValue({
      location: { city: 'Pune' },
      aqi_report: { naqi: 100, category: 'Moderate', pm25: 45 },
      llm_provider: 'groq',
      recommendations: { summary: 'ok' },
    })
  })

  it('populates and submits the Pune preset payload', async () => {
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

    expect(screen.getByDisplayValue('Pune')).toBeInTheDocument()
    expect(screen.getByDisplayValue('18.5204')).toBeInTheDocument()
    expect(screen.getByDisplayValue('73.8567')).toBeInTheDocument()
  })

  it('submits a manually edited form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.clear(screen.getByLabelText(/^city$/i))
    await user.type(screen.getByLabelText(/^city$/i), 'Mumbai')
    await user.clear(screen.getByLabelText(/latitude/i))
    await user.type(screen.getByLabelText(/latitude/i), '19.076')
    await user.clear(screen.getByLabelText(/longitude/i))
    await user.type(screen.getByLabelText(/longitude/i), '72.8777')
    await user.click(screen.getByRole('button', { name: /analyze my air quality/i }))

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

  it('shows validation errors and does not submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.clear(screen.getByLabelText(/^city$/i))
    await user.clear(screen.getByLabelText(/latitude/i))
    await user.type(screen.getByLabelText(/latitude/i), '91')
    await user.clear(screen.getByLabelText(/longitude/i))
    fireEvent.submit(screen.getByRole('form'))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText(/city is required/i)).toBeInTheDocument()
    expect(screen.getByText(/latitude must be between/i)).toBeInTheDocument()
  })

  it('fills coordinates from geolocation', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    const getCurrentPosition = vi.fn((success) => {
      success({ coords: { latitude: 12.97, longitude: 77.59 } })
    })

    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    })

    render(<IntakeForm onSubmit={onSubmit} isSubmitting={false} />)

    await user.click(screen.getByRole('button', { name: /use my location/i }))

    await waitFor(() => {
      expect(screen.getByDisplayValue('12.9700')).toBeInTheDocument()
      expect(screen.getByDisplayValue('77.5900')).toBeInTheDocument()
    })
  })
})
