import React, { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LocationCombobox from './LocationCombobox.jsx'

const mockSearchLocations = vi.fn()

vi.mock('../api/client.js', () => ({
  searchLocations: (...args) => mockSearchLocations(...args),
}))

const suggestions = [
  {
    label: 'Delhi, New Delhi, Delhi, India',
    city: 'Delhi',
    state: 'Delhi',
    lat: 28.6139,
    lon: 77.209,
  },
  {
    label: 'Dehradun, Dehradun, Uttarakhand, India',
    city: 'Dehradun',
    state: 'Uttarakhand',
    lat: 30.3165,
    lon: 78.0322,
  },
]

function Harness() {
  const [value, setValue] = useState('')

  return (
    <LocationCombobox
      id="city"
      aria-label="City"
      value={value}
      onChange={setValue}
      onSelect={(suggestion) => setValue(suggestion.city)}
    />
  )
}

describe('LocationCombobox', () => {
  beforeEach(() => {
    mockSearchLocations.mockReset()
    mockSearchLocations.mockResolvedValue(suggestions)
  })

  it('supports arrow navigation and escape to close suggestions', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    const input = screen.getByRole('combobox', { name: /city/i })
    await user.type(input, 'Del')

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument()
    })
    expect(mockSearchLocations).toHaveBeenCalledWith('Del', expect.any(Object))

    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', 'city-option-0')

    await user.keyboard('{ArrowDown}')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', 'city-option-1')

    await user.keyboard('{ArrowUp}')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', 'city-option-0')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('selects an option with the keyboard and closes the listbox', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    const input = screen.getByRole('combobox', { name: /city/i })
    await user.type(input, 'Del')
    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument())

    await user.keyboard('{Enter}')

    await waitFor(() => expect(input).toHaveValue('Delhi'))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
