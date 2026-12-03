/**
 * Variant and edge-case coverage for the vendored components.
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  Badge,
  Button,
  Card,
  Dialog,
  Icon,
  IconButton,
  Input,
  Logo,
  LogoMark,
  SectionHeader,
  Toast,
} from '..'

describe('Card', () => {
  it('renders eyebrow, title, description, children and footer', () => {
    render(
      <Card
        as="article"
        padding="sm"
        eyebrow="2026 · Links"
        title="Title"
        description="Desc"
        footer="Foot"
      >
        Body
      </Card>,
    )

    const card = screen.getByRole('article')
    expect(card).toHaveClass('al-card', 'al-card--pad-sm')
    for (const text of ['2026 · Links', 'Title', 'Desc', 'Body', 'Foot']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })

  it('renders a bare card with default padding', () => {
    const { container } = render(<Card>Only body</Card>)

    expect(container.firstChild).toHaveClass('al-card')
    expect(container.firstChild).not.toHaveClass('al-card--pad-md')
  })
})

describe('Button variants', () => {
  it('places icons before or after the label', () => {
    const { container, rerender } = render(<Button icon="copy">Copy</Button>)
    expect(container.querySelector('.al-icon--lead')).toHaveAttribute('data-icon', 'copy')

    rerender(
      <Button icon="arrow-right" iconPosition="right" size="lg" variant="secondary" fullWidth>
        Next
      </Button>,
    )
    expect(container.querySelector('.al-icon--trail')).toHaveAttribute('data-icon', 'arrow-right')
    expect(screen.getByRole('button')).toHaveClass(
      'al-btn--lg',
      'al-btn--secondary',
      'al-btn--full',
    )
  })

  it('stays a button when disabled even with an href', () => {
    render(
      <Button href="/x" disabled>
        Go
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled()
  })
})

describe('IconButton variants', () => {
  it('shows the loader and disables itself while loading', () => {
    render(<IconButton icon="trash-2" label="Delete" loading size="sm" variant="secondary" />)

    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('uses the large icon size', () => {
    const { container } = render(<IconButton icon="x" label="Close" size="lg" />)

    expect(container.querySelector('svg')).toHaveAttribute('width', '20')
  })
})

describe('Icon with a title', () => {
  it('is exposed as an image', () => {
    render(<Icon name="link" title="Short link" />)

    expect(screen.getByRole('img', { name: 'Short link' })).toBeInTheDocument()
  })
})

describe('Input affixes', () => {
  it('renders icon and node affixes and size modifiers', () => {
    const { container } = render(
      <Input label="URL" prefix="link" suffix={<span>.com</span>} size="lg" disabled id="url" />,
    )

    expect(container.querySelector('[data-icon="link"]')).toBeInTheDocument()
    expect(screen.getByText('.com')).toBeInTheDocument()
    expect(container.querySelector('.al-control')).toHaveClass(
      'al-control--lg',
      'al-control--disabled',
    )
    expect(screen.getByLabelText('URL')).toHaveAttribute('id', 'url')
  })
})

describe('Badge variants', () => {
  it('renders a dot and the mono and small modifiers', () => {
    const { container } = render(
      <Badge tone="warning" variant="outline" size="sm" dot mono>
        Expires soon
      </Badge>,
    )

    expect(container.querySelector('.al-badge__dot')).toBeInTheDocument()
    expect(container.firstChild).toHaveClass('al-badge--sm', 'al-badge--mono', 'al-badge--outline')
  })
})

describe('Logo', () => {
  it('renders as a named link with an optional suffix', () => {
    render(<Logo href="/" small="url shortener" />)

    expect(screen.getByRole('link', { name: 'Alined Labs' })).toHaveAttribute('href', '/')
    expect(screen.getByText('url shortener')).toBeInTheDocument()
  })

  it('draws the mark without its frame', () => {
    const { container } = render(<LogoMark frame={false} size={16} />)

    expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 3 3')
  })
})

describe('SectionHeader variants', () => {
  it('renders description, action, children and modifiers', () => {
    const { container } = render(
      <SectionHeader
        title="T"
        description="D"
        action={<button type="button">A</button>}
        size="sm"
        hairline
      >
        <p>Child</p>
      </SectionHeader>,
    )

    expect(container.firstChild).toHaveClass('al-section--sm', 'al-section--hairline')
    expect(screen.getByText('D')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'A' })).toBeInTheDocument()
    expect(screen.getByText('Child')).toBeInTheDocument()
    expect(container.querySelector('.al-section__index')).toBeNull()
  })
})

describe('Toast variants', () => {
  it('renders a neutral toast without icon or close button', () => {
    const { container } = render(<Toast title="Saved." description="All good." />)

    expect(container.querySelector('.al-toast--no-icon')).toBeInTheDocument()
    expect(screen.getByText('All good.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it.each(['warning', 'danger'] as const)('shows an icon for %s', (tone) => {
    const { container } = render(<Toast title="Heads up." tone={tone} />)

    expect(container.querySelector('.al-toast__icon')).toBeInTheDocument()
  })
})

describe('Dialog focus management', () => {
  it('traps Tab inside and wraps in both directions', async () => {
    const user = userEvent.setup()
    render(
      <Dialog
        open
        onClose={() => {}}
        title="Confirm"
        description="Sure?"
        size="sm"
        footer={<button type="button">Delete</button>}
      />,
    )
    const close = screen.getByRole('button', { name: 'Close' })
    const del = screen.getByRole('button', { name: 'Delete' })
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Sure?')
    expect(close).toHaveFocus()

    await user.tab()
    expect(del).toHaveFocus()
    await user.tab()
    expect(close).toHaveFocus()
    await user.tab({ shift: true })
    expect(del).toHaveFocus()
  })

  it('closes when the overlay is clicked, not the panel', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn<() => void>()
    render(
      <Dialog open onClose={onClose} title="Confirm">
        <p>Body</p>
      </Dialog>,
    )

    await user.click(screen.getByText('Body'))
    expect(onClose).not.toHaveBeenCalled()

    const overlay = document.querySelector('.al-dialog__overlay')
    if (!overlay) throw new Error('overlay missing')
    await user.pointer({ keys: '[MouseLeft]', target: overlay })
    expect(onClose).toHaveBeenCalledOnce()
  })
})
