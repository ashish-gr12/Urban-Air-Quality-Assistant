import React from 'react'
import { render, screen } from '@testing-library/react'
import AnalysisResult from './AnalysisResult.jsx'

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
  recommendations: {
    summary: 'Limit outdoor exposure today.',
    outdoor_recommendations: ['Wear an N95 outdoors.'],
    indoor_hacks: ['Keep windows closed.'],
    impact_justifications: [{ recommendation: 'N95', why: 'Filters PM2.5.' }],
  },
  llm_provider: 'rule-based',
  meta: {
    fallback_used: false,
    llm_fallback_used: true,
    llm_failure_reason: 'All LLM providers failed',
    llm_attempts: [
      { provider: 'groq', status: 'failed', detail: 'HTTP 429' },
      { provider: 'openrouter', status: 'failed', detail: 'request timed out' },
    ],
  },
}

describe('AnalysisResult', () => {
  it('renders AQI, provider fallback, and advice', () => {
    render(<AnalysisResult data={sampleData} />)

    expect(screen.getByRole('heading', { name: /delhi/i })).toBeInTheDocument()
    expect(screen.getByText('312')).toBeInTheDocument()
    expect(screen.getByText('Rule-based safety net')).toBeInTheDocument()
    expect(screen.getByText(/all ai providers were unavailable/i)).toBeInTheDocument()
    expect(screen.getByText('Limit outdoor exposure today.')).toBeInTheDocument()
    expect(screen.getByText('Wear an N95 outdoors.')).toBeInTheDocument()
  })
})