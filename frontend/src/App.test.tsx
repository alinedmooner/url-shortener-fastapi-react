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
