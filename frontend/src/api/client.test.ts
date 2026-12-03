/**
 * Tests for the typed API client and its error normalisation.
 */
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/server'
import { makeLink } from '../test/fixtures'
import { api, ApiError } from './client'

describe('api.createLink', () => {
  it('posts the payload and returns the link', async () => {
    let body: unknown
    server.use(
      http.post('/api/links', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(makeLink(), { status: 201 })
      }),
    )

    const link = await api.createLink({ target_url: 'https://example.com', custom_code: 'promo' })

    expect(body).toEqual({ target_url: 'https://example.com', custom_code: 'promo' })
    expect(link.code).toBe('aB3xK9')
  })

  it('turns string details into an ApiError', async () => {
    server.use(
      http.post('/api/links', () =>
        HttpResponse.json({ detail: 'That alias is already taken.' }, { status: 409 }),
      ),
    )

    const error = await api.createLink({ target_url: 'https://e.com' }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, message: 'That alias is already taken.' })
  })

  it('maps FastAPI validation errors to friendly field messages', async () => {
    server.use(
      http.post('/api/links', () =>
        HttpResponse.json(
          {
            detail: [
              {
                loc: ['body', 'target_url'],
                msg: 'Input should be a valid URL',
                type: 'url_parsing',
              },
              {
                loc: ['body'],
                msg: 'Value error, URLs with embedded credentials are not allowed',
                type: 'value_error',
              },
            ],
          },
          { status: 422 },
        ),
      ),
    )

    const error = (await api.createLink({ target_url: 'x' }).catch((e: unknown) => e)) as ApiError

    expect(error.fields).toEqual({
      target_url: 'Enter a full URL that starts with http:// or https://.',
    })
    expect(error.message).toBe('URLs with embedded credentials are not allowed.')
  })

  it('explains network failures', async () => {
    server.use(http.post('/api/links', () => HttpResponse.error()))

    const error = await api.createLink({ target_url: 'https://e.com' }).catch((e: unknown) => e)

    expect(error).toMatchObject({
      status: 0,
      message: "Can't reach the server. Check your connection and try again.",
    })
  })

  it('falls back to a generic message for unexpected bodies', async () => {
    server.use(http.post('/api/links', () => new HttpResponse('oops', { status: 500 })))

    const error = await api.createLink({ target_url: 'https://e.com' }).catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 500, message: 'Something went wrong (error 500).' })
  })
})

describe('api.deleteLink', () => {
  it('resolves with no body on 204', async () => {
    server.use(http.delete('/api/links/:code', () => new HttpResponse(null, { status: 204 })))

    await expect(api.deleteLink('abc')).resolves.toBeUndefined()
  })
})

describe('api.listLinks', () => {
  it('passes paging parameters', async () => {
    let url = ''
    server.use(
      http.get('/api/links', ({ request }) => {
        url = request.url
        return HttpResponse.json({ items: [], total: 0, limit: 10, offset: 20 })
      }),
    )

    await api.listLinks({ limit: 10, offset: 20 })

    expect(new URL(url).searchParams.toString()).toBe('limit=10&offset=20')
  })
})
