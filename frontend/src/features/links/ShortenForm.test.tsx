/**
 * Tests for the shorten form.
 */
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { makeLink } from '../../test/fixtures'
import { renderWithProviders } from '../../test/render'
import { server } from '../../test/server'
import { ShortenForm } from './ShortenForm'

describe('ShortenForm', () => {
  it('shortens a URL, shows the short link and copies it', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    server.use(
      http.post('/api/links', () =>
        HttpResponse.json(makeLink({ short_url: 'http://sho.rt/aB3xK9' }), { status: 201 }),
      ),
    )
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com/a/very/long/path')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    const result = await screen.findByRole('link', { name: 'http://sho.rt/aB3xK9' })
    expect(result).toHaveAttribute('href', 'http://sho.rt/aB3xK9')
    expect(screen.getByLabelText('Long URL')).toHaveValue('')

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith('http://sho.rt/aB3xK9')
    expect(await screen.findByText('Link copied.')).toBeInTheDocument()
  })

  it('sends the alias and an ISO expiry when given', async () => {
    const user = userEvent.setup()
    let body: Record<string, unknown> = {}
    server.use(
      http.post('/api/links', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(makeLink({ code: 'promo-2027' }), { status: 201 })
      }),
    )
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.type(screen.getByLabelText(/custom alias/i), 'promo-2027')
    await user.type(screen.getByLabelText(/expires/i), '2099-01-31T12:00')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    await screen.findByRole('link', { name: /promo-2027/ })
    expect(body.custom_code).toBe('promo-2027')
    expect(body.expires_at).toBe(new Date('2099-01-31T12:00').toISOString())
  })

  it('shows a taken alias next to the alias field', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('/api/links', () =>
        HttpResponse.json({ detail: 'That alias is already taken.' }, { status: 409 }),
      ),
    )
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.type(screen.getByLabelText(/custom alias/i), 'taken')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That alias is already taken.')
    expect(screen.getByLabelText(/custom alias/i)).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows URL validation errors next to the URL field', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('/api/links', () =>
        HttpResponse.json(
          { detail: [{ loc: ['body', 'target_url'], msg: 'bad', type: 'url_parsing' }] },
          { status: 422 },
        ),
      ),
    )
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/starts with http/)
    expect(screen.getByLabelText('Long URL')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows form-level errors that belong to no field', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('/api/links', () =>
        HttpResponse.json({ detail: 'Too many requests. Try again in a minute.' }, { status: 429 }),
      ),
    )
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests.')
  })

  it('refuses an expiry in the past without calling the API', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.type(screen.getByLabelText(/expires/i), '2000-01-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Pick a time in the future.')
  })

  it('disables the button while the request is in flight', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('/api/links', async () => {
        await delay(50)
        return HttpResponse.json(makeLink(), { status: 201 })
      }),
    )
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))

    expect(screen.getByRole('button', { name: /shorten link/i })).toBeDisabled()
    await screen.findByRole('link', { name: /aB3xK9/ })
  })

  it('reports a failed copy', async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    server.use(http.post('/api/links', () => HttpResponse.json(makeLink(), { status: 201 })))
    renderWithProviders(<ShortenForm />)

    await user.type(screen.getByLabelText('Long URL'), 'https://example.com')
    await user.click(screen.getByRole('button', { name: 'Shorten link' }))
    await user.click(await screen.findByRole('button', { name: 'Copy link' }))

    expect(await screen.findByText(/copy failed/i)).toBeInTheDocument()
  })
})
