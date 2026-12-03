/**
 * Smoke test for the application shell.
 */
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('renders the page heading', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /shorten a link/i })).toBeInTheDocument()
  })
})
