/**
 * Sample API payloads.
 */
import type { Link } from '../api/types'

/**
 * Build a link payload.
 *
 * @param overrides - Fields to change.
 * @returns A complete link.
 */
export function makeLink(overrides: Partial<Link> = {}): Link {
  const code = overrides.code ?? 'aB3xK9'
  return {
    code,
    short_url: `http://localhost:8000/${code}`,
    target_url: 'https://example.com/a/very/long/path',
    is_custom: false,
    is_active: true,
    expires_at: null,
    created_at: '2026-12-01T10:00:00Z',
    click_count: 0,
    ...overrides,
  }
}
