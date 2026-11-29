import React from 'react'
import { render, screen } from '@testing-library/react'
import AqiBanner from './AqiBanner.jsx'

const sampleData = {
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
  meta: { fallback_used: true, llm_fallback_used: false },
}

describe('AqiBanner', () => {
  it('renders AQI details and fallback notice', () => {
    render(<AqiBanner data={sampleData} />)

    expect(screen.getByRole('heading', { name: /delhi/i })).toBeInTheDocument()
    expect(screen.getByText('312')).toBeInTheDocument()
    expect(screen.getByText('Very Poor')).toBeInTheDocument()
    expect(screen.getByText('135.6 ug/m3')).toBeInTheDocument()
    expect(screen.getByText('Anand Vihar, Delhi - DPCC')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /openaq v3/i })).toHaveAttribute(
      'href',
      'https://explore.openaq.org/locations/8118',
    )
    expect(screen.getByText(/fallback provider/i)).toBeInTheDocument()
  })
})