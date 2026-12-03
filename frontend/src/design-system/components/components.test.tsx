/**
 * Behavioural tests for the vendored Alined Labs components.
 */
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Badge, Button, Dialog, Icon, IconButton, Input, Loader, SectionHeader, Toast } from '..'

describe('Button', () => {
  it('renders a typed button with its label', () => {
    render(<Button>Shorten</Button>)

    const button = screen.getByRole('button', { name: 'Shorten' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveClass('al-btn', 'al-btn--primary')
  })

  it('is disabled and busy while loading', () => {
    render(<Button loading>Shorten</Button>)

    const button = screen.getByRole('button', { name: /shorten/i })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })

  it('renders a link when given an href', () => {
    render(
      <Button href="/docs" variant="link">
        Docs
      </Button>,
    )

    expect(screen.getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs')
  })
})

describe('IconButton', () => {
  it('uses its label as the accessible name', () => {
    render(<IconButton icon="copy" label="Copy link" />)

    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
  })
})

describe('Icon', () => {
  it('is decorative unless titled', () => {
    const { container } = render(<Icon name="check" />)

    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('data-icon', 'check')
  })
})

describe('Input', () => {
  it('associates the label, marks optional fields and links the helper', () => {
    render(<Input label="Alias" optional helper="Letters and digits." />)

    const field = screen.getByLabelText(/alias/i)
    expect(screen.getByText('Optional')).toBeInTheDocument()
    expect(field).toHaveAccessibleDescription('Letters and digits.')
  })

  it('announces errors and marks the field invalid', () => {
    render(<Input label="URL" error="That URL doesn't look right." />)

    expect(screen.getByRole('alert')).toHaveTextContent("That URL doesn't look right.")
    expect(screen.getByLabelText('URL')).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('Badge', () => {
  it('carries meaning in text, not colour alone', () => {
    render(<Badge tone="success">Active</Badge>)

    expect(screen.getByText('Active')).toBeInTheDocument()
  })
})

describe('Loader', () => {
  it('is announced as a status', () => {
    render(<Loader label="Loading links" />)

    expect(screen.getByRole('status', { name: 'Loading links' })).toBeInTheDocument()
  })
})

describe('SectionHeader', () => {
  it('renders the index, label and a level-two title', () => {
    render(<SectionHeader index="01" label="Links" title="Your links" />)

    expect(screen.getByRole('heading', { level: 2, name: 'Your links' })).toBeInTheDocument()
    expect(screen.getByText('01')).toBeInTheDocument()
  })
})

describe('Dialog', () => {
  /**
   * Opener + dialog harness.
   *
   * @returns A button that opens a dialog.
   */
  function Harness() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <Dialog open={open} onClose={() => setOpen(false)} title="Delete link?">
          <p>This cannot be undone.</p>
        </Dialog>
      </>
    )
  }

  it('opens as a labelled modal and closes on Escape, returning focus', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open' })

    await user.click(opener)
    expect(screen.getByRole('dialog', { name: 'Delete link?' })).toHaveAttribute(
      'aria-modal',
      'true',
    )

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('closes from its close button', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('dismisses itself after its duration', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn<() => void>()
    render(<Toast title="Link copied." tone="success" onDismiss={onDismiss} duration={3000} />)

    expect(screen.getByRole('status')).toHaveTextContent('Link copied.')
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})
