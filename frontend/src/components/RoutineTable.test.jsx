import React from 'react'
import { render, screen } from '@testing-library/react'
import RoutineTable from './RoutineTable.jsx'

const routinePlanner = [
  {
    time_of_day: 'Evening',
    original: 'Evening walk',
    swap: 'Skip the walk',
    reason: 'Peak smog raises exposure.',
  },
  {
    time_of_day: 'Morning',
    original: 'Morning walk',
    swap: 'Indoor workout',
    reason: 'Morning PM2.5 is elevated.',
  },
  {
    time_of_day: 'Midday',
    original: 'Outdoor lunch',
    swap: 'Lunch indoors',
    reason: 'Prolonged outdoor time adds exposure.',
  },
]

describe('RoutineTable', () => {
  it('renders the three routine slots in order', () => {
    render(<RoutineTable routinePlanner={routinePlanner} />)

    const rows = screen.getAllByRole('row')
    expect(rows).toHaveLength(4)
    expect(rows[1]).toHaveTextContent('Morning')
    expect(rows[2]).toHaveTextContent('Midday')
    expect(rows[3]).toHaveTextContent('Evening')

    expect(screen.getByText('Morning walk')).toBeInTheDocument()
    expect(screen.getByText('Indoor workout')).toBeInTheDocument()
    expect(screen.getByText('Morning PM2.5 is elevated.')).toBeInTheDocument()
    expect(screen.getByText('Evening walk')).toBeInTheDocument()
    expect(screen.getByText('Skip the walk')).toBeInTheDocument()
    expect(screen.getByText('Peak smog raises exposure.')).toBeInTheDocument()
  })

  it('renders an accessible table caption', () => {
    render(<RoutineTable routinePlanner={routinePlanner} />)

    expect(
      screen.getByText('Morning, midday, and evening routine swaps with reasons'),
    ).toBeInTheDocument()
  })

  it('renders a safe fallback when no routines are available', () => {
    render(<RoutineTable routinePlanner={[]} />)

    expect(screen.getByText(/no routine swaps are available/i)).toBeInTheDocument()
  })
})