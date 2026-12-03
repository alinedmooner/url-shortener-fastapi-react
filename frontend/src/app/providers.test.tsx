/**
 * Tests for the application-wide providers.
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider, useTheme } from './theme'
import { ToastProvider, useToast } from './toast'

/**
 * Exposes the theme context through a button.
 *
 * @returns A toggle showing the current theme.
 */
function ThemeProbe() {
  const { theme, toggle } = useTheme()
  return (
    <button type="button" onClick={toggle}>
      {theme}
    </button>
  )
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
  })

  it('applies the theme to <html> and persists the choice', async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')

    await user.click(screen.getByRole('button', { name: 'light' }))

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('restores a saved theme', () => {
    localStorage.setItem('theme', 'dark')
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    expect(screen.getByRole('button', { name: 'dark' })).toBeInTheDocument()
  })

  it('throws a helpful error outside its provider', () => {
    expect(() => render(<ThemeProbe />)).toThrow(/ThemeProvider/)
  })
})

/**
 * Fires a toast through the context.
 *
 * @returns A button that shows a toast.
 */
function ToastProbe() {
  const toast = useToast()
  return (
    <button type="button" onClick={() => toast.show({ title: 'Link copied.', tone: 'success' })}>
      Notify
    </button>
  )
}

describe('ToastProvider', () => {
  it('shows toasts in a polite live region and lets them be dismissed', async () => {
    const user = userEvent.setup()
    render(
      <ToastProvider>
        <ToastProbe />
      </ToastProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Notify' }))
    expect(screen.getByRole('status')).toHaveTextContent('Link copied.')

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('ThemeProvider without a saved choice', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('data-theme')
  })

  it('follows the operating system preference', () => {
    localStorage.clear()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('dark') }))

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    )

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })
})

describe('useToast', () => {
  it('throws a helpful error outside its provider', () => {
    expect(() => render(<ToastProbe />)).toThrow(/ToastProvider/)
  })
})
