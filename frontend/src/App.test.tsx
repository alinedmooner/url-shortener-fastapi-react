/**
 * Smoke test for the application shell.
 */
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('renders the brand, the page heading and a theme switch', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /shorten a link/i })).toBeInTheDocument()
    expect(screen.getByLabelText('Alined Labs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /switch to dark theme/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /skip to content/i })).toHaveAttribute('href', '#main')
  })
})

describe('App theme switch', () => {
  it('flips the label after switching', async () => {
    const { default: userEvent } = await import('@testing-library/user-event')
    const user = userEvent.setup()
    localStorage.clear()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }))

    expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument()
  })
})
