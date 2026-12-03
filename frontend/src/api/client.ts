/**
 * Typed HTTP client for the shortener API (**Module** pattern).
 *
 * Every request goes through {@link request}, which turns the backend's error
 * bodies into one {@link ApiError} shape: a message for the form and, for
 * validation errors, a message per field.
 */
import type { Link, LinkCreate, LinkPage, LinkStats, PageParams } from './types'

/** API origin. Empty means same origin (Vite proxy in development, Caddy in production). */
const BASE_URL: string = import.meta.env.VITE_API_URL ?? ''

/** Friendly messages for FastAPI validation errors, by request field. */
const FIELD_MESSAGES: Record<string, string> = {
  target_url: 'Enter a full URL that starts with http:// or https://.',
  custom_code: 'Use 4 to 32 letters, digits, hyphens or underscores.',
  expires_at: 'Pick a valid date and time.',
}

/** Error raised for any failed API call. */
export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number
  /** Messages keyed by request field, for inline form errors. */
  readonly fields: Record<string, string>

  /**
   * Create an API error.
   *
   * @param status - HTTP status, 0 for network failures.
   * @param message - Sentence to show to the user.
   * @param fields - Per-field messages.
   */
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

interface ValidationIssue {
  loc: Array<string | number>
  msg: string
}

/**
 * Turn a raw Pydantic message into a sentence.
 *
 * @param msg - Message such as "Value error, URLs with ... are not allowed".
 * @returns The message without the prefix, capitalised, ending in a full stop.
 */
function toSentence(msg: string): string {
  const text = msg.replace(/^Value error, /, '').trim()
  const capitalised = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(capitalised) ? capitalised : `${capitalised}.`
}

/**
 * Build an {@link ApiError} from a failed response.
 *
 * @param response - Non-2xx response.
 * @returns The normalised error.
 */
async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null)
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return new ApiError(response.status, detail)
  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {}
    let formMessage = ''
    for (const issue of detail as ValidationIssue[]) {
      const field = issue.loc[1]
      if (typeof field === 'string')
        fields[field] ??= FIELD_MESSAGES[field] ?? toSentence(issue.msg)
      else formMessage ||= toSentence(issue.msg)
    }
    return new ApiError(response.status, formMessage || 'Check the highlighted fields.', fields)
  }
  return new ApiError(response.status, `Something went wrong (error ${response.status}).`)
}

/**
 * Send a JSON request.
 *
 * @param path - API path starting with `/api`.
 * @param init - Fetch options.
 * @returns The parsed body, or `undefined` for 204 responses.
 * @throws {ApiError} When the request fails or the server is unreachable.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  }
  if (!response.ok) throw await toApiError(response)
  return (response.status === 204 ? undefined : await response.json()) as T
}

/** Endpoints of the shortener API. */
export const api = {
  /**
   * Shorten a URL.
   *
   * @param data - Destination, optional alias and expiry.
   * @returns The new link.
   */
  createLink: (data: LinkCreate) =>
    request<Link>('/api/links', { method: 'POST', body: JSON.stringify(data) }),

  /**
   * List links, newest first.
   *
   * @param page - Paging parameters.
   * @returns One page of links.
   */
  listLinks: ({ limit, offset }: PageParams) =>
    request<LinkPage>(
      `/api/links?${new URLSearchParams({ limit: String(limit), offset: String(offset) })}`,
    ),

  /**
   * Read a link's analytics.
   *
   * @param code - Short code.
   * @returns The link with its stats.
   */
  getStats: (code: string) => request<LinkStats>(`/api/links/${encodeURIComponent(code)}`),

  /**
   * Delete a link and its history.
   *
   * @param code - Short code.
   * @returns Nothing.
   */
  deleteLink: (code: string) =>
    request<void>(`/api/links/${encodeURIComponent(code)}`, { method: 'DELETE' }),
}
