import React from 'react'
import { render, screen } from '@testing-library/react'
import AdvicePanel from './AdvicePanel.jsx'

const sampleData = {
  recommendations: {
    summary: 'Air quality is very poor today.',
    outdoor_recommendations: ['Wear an N95 outdoors.', 'Avoid outdoor exercise.'],
    indoor_hacks: ['Run the purifier.', 'Keep windows closed.'],
    impact_justifications: [
      {
        recommendation: 'Wearing an N95',
        why: 'Filters fine PM2.5 particles.',
      },
    ],
  },
}

describe('AdvicePanel', () => {
  it('renders summary, recommendations, and justifications', () => {
    render(<AdvicePanel data={sampleData} />)

    expect(screen.getByText('Air quality is very poor today.')).toBeInTheDocument()
    expect(screen.getByText('Wear an N95 outdoors.')).toBeInTheDocument()
    expect(screen.getByText('Run the purifier.')).toBeInTheDocument()
    expect(screen.getByText('Wearing an N95')).toBeInTheDocument()
    expect(screen.getByText('Filters fine PM2.5 particles.')).toBeInTheDocument()
  })
})