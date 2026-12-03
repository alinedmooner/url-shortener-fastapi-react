/**
 * Tests for the links table: loading, empty, error, paging, delete, stats.
 */
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { LinkPage, LinkStats } from '../../api/types'
import { makeLink } from '../../test/fixtures'
import { renderWithProviders } from '../../test/render'
import { server } from '../../test/server'
import { LinksSection } from './LinksSection'

/**
 * Build a page payload.
 *
 * @param items - Links on the page.
 * @param total - Total links.
 * @param offset - Offset of the page.
 * @returns The page.
 */
function page(items = [makeLink()], total = items.length, offset = 0): LinkPage {
  return { items, total, limit: 20, offset }
}

describe('LinksSection', () => {
  it('shows the loader, then one row per link', async () => {
    server.use(
      http.get('/api/links', () =>
        HttpResponse.json(
          page([
            makeLink({ code: 'aB3xK9', click_count: 12, target_url: 'https://docs.example.com/x' }),
            makeLink({ code: 'promo', is_custom: true, expires_at: '2000-01-01T00:00:00Z' }),
          ]),
        ),
      ),
    )
    renderWithProviders(<LinksSection />)

    expect(screen.getByRole('status', { name: 'Loading links' })).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: 'Your links' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(within(rows[0]!).getByRole('link', { name: 'aB3xK9' })).toHaveAttribute(
      'href',
      'http://localhost:8000/aB3xK9',
    )
    expect(within(rows[0]!).getByText('docs.example.com')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('12')).toBeInTheDocument()
    expect(within(rows[0]!).getByText('Active')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Expired')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    server.use(http.get('/api/links', () => HttpResponse.json(page([], 0))))
    renderWithProviders(<LinksSection />)

    expect(await screen.findByText('No links yet. Shorten one above.')).toBeInTheDocument()
  })

  it('shows errors with a retry', async () => {
    const user = userEvent.setup()
    let calls = 0
    server.use(
      http.get('/api/links', () => {
        calls += 1
        return calls === 1
          ? HttpResponse.json({ detail: 'Database unavailable.' }, { status: 503 })
          : HttpResponse.json(page())
      }),
    )
    renderWithProviders(<LinksSection />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })

  it('pages through links', async () => {
    const user = userEvent.setup()
    const offsets: string[] = []
    server.use(
      http.get('/api/links', ({ request }) => {
        const offset = new URL(request.url).searchParams.get('offset') ?? '0'
        offsets.push(offset)
        const count = offset === '0' ? 20 : 5
        const items = Array.from({ length: count }, (_, i) =>
          makeLink({ code: `code${Number(offset) + i}` }),
        )
        return HttpResponse.json(page(items, 25, Number(offset)))
      }),
    )
    renderWithProviders(<LinksSection />)

    expect(await screen.findByText('1–20 of 25')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(await screen.findByText('21–25 of 25')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'code20' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    expect(offsets).toContain('20')
  })

  it('deletes a link after confirmation', async () => {
    const user = userEvent.setup()
    let items = [makeLink({ code: 'bye123' })]
    const deleted: string[] = []
    server.use(
      http.get('/api/links', () => HttpResponse.json(page(items))),
      http.delete('/api/links/:code', ({ params }) => {
        deleted.push(String(params.code))
        items = []
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderWithProviders(<LinksSection />)

    await user.click(await screen.findByRole('button', { name: 'Delete bye123' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete this link?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete link' }))

    expect(deleted).toEqual(['bye123'])
    expect(await screen.findByText('Link deleted.')).toBeInTheDocument()
    expect(await screen.findByText('No links yet. Shorten one above.')).toBeInTheDocument()
  })

  it('keeps the link when deletion is cancelled', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('/api/links', () => HttpResponse.json(page([makeLink({ code: 'keep12' })]))),
    )
    renderWithProviders(<LinksSection />)

    await user.click(await screen.findByRole('button', { name: 'Delete keep12' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'keep12' })).toBeInTheDocument()
  })

  it('reports a failed deletion', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('/api/links', () => HttpResponse.json(page([makeLink({ code: 'stuck1' })]))),
      http.delete('/api/links/:code', () =>
        HttpResponse.json({ detail: 'That link does not exist.' }, { status: 404 }),
      ),
    )
    renderWithProviders(<LinksSection />)

    await user.click(await screen.findByRole('button', { name: 'Delete stuck1' }))
    await user.click(screen.getByRole('button', { name: 'Delete link' }))

    expect(await screen.findByText('That link does not exist.')).toBeInTheDocument()
  })

  it('copies a short link from its row', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    server.use(
      http.get('/api/links', () => HttpResponse.json(page([makeLink({ code: 'cp1234' })]))),
    )
    renderWithProviders(<LinksSection />)

    await user.click(await screen.findByRole('button', { name: 'Copy cp1234' }))

    expect(writeText).toHaveBeenCalledWith('http://localhost:8000/cp1234')
  })

  it('opens the stats view with totals and a daily chart', async () => {
    const user = userEvent.setup()
    const days = Array.from({ length: 30 }, (_, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, '0')}`,
      clicks: i === 29 ? 7 : 0,
    }))
    const stats: LinkStats = {
      ...makeLink({ code: 'st4t5x', click_count: 7 }),
      unique_visitors: 3,
      clicks_by_day: days,
    }
    server.use(
      http.get('/api/links', () => HttpResponse.json(page([makeLink({ code: 'st4t5x' })]))),
      http.get('/api/links/:code', () => HttpResponse.json(stats)),
    )
    renderWithProviders(<LinksSection />)

    await user.click(await screen.findByRole('button', { name: 'Stats for st4t5x' }))

    const dialog = await screen.findByRole('dialog', { name: 'Stats · st4t5x' })
    expect(await within(dialog).findByText('Total clicks')).toBeInTheDocument()
    expect(within(dialog).getByText('7', { selector: '.stat__value' })).toBeInTheDocument()
    expect(within(dialog).getByText('3', { selector: '.stat__value' })).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: /clicks per day/i })).toBeInTheDocument()
    expect(within(dialog).getByRole('table', { name: /clicks per day/i })).toBeInTheDocument()
  })
})
