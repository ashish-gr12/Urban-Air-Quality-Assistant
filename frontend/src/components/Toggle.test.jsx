import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import Toggle from './Toggle.jsx'

describe('Toggle', () => {
  it('renders an accessible switch', () => {
    render(
      <Toggle
        id="air-purifier"
        label="Has HEPA air purifier"
        checked={false}
        onChange={() => {}}
      />,
    )

    const toggle = screen.getByRole('switch', { name: /has hepa air purifier/i })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
  })

  it('applies the checked transform class', () => {
    const { container } = render(
      <Toggle
        id="air-purifier"
        label="Has HEPA air purifier"
        checked={true}
        onChange={() => {}}
      />,
    )

    expect(container.querySelector('.translate-x-5')).toBeInTheDocument()
  })

  it('calls onChange when activated with the keyboard', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <Toggle
        id="air-purifier"
        label="Has HEPA air purifier"
        checked={false}
        onChange={onChange}
      />,
    )

    await user.tab()
    await user.keyboard(' ')

    expect(onChange).toHaveBeenCalledWith(true)
  })
})