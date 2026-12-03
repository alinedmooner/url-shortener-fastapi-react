/**
 * API contract, mirroring the backend's Pydantic schemas.
 */

/** A short link as returned by the API. */
export interface Link {
  /** Short code. */
  code: string
  /** Absolute short URL, ready to share. */
  short_url: string
  /** Destination. */
  target_url: string
  /** Whether the code is a user-chosen alias. */
  is_custom: boolean
  /** Whether the redirect is enabled. */
  is_active: boolean
  /** ISO expiry instant, if any. */
  expires_at: string | null
  /** ISO creation instant. */
  created_at: string
  /** Total visits. */
  click_count: number
}

/** Body of `POST /api/links`. */
export interface LinkCreate {
  /** Destination URL. */
  target_url: string
  /** Optional alias. */
  custom_code?: string
  /** Optional ISO expiry instant. */
  expires_at?: string
}

/** One page of links. */
export interface LinkPage {
  /** Links on this page, newest first. */
  items: Link[]
  /** Links overall. */
  total: number
  /** Page size. */
  limit: number
  /** Links skipped. */
  offset: number
}

/** Clicks on one UTC day. */
export interface DailyClicks {
  /** ISO date (YYYY-MM-DD). */
  day: string
  /** Visits that day. */
  clicks: number
}

/** A link with analytics. */
export interface LinkStats extends Link {
  /** Distinct visitors. */
  unique_visitors: number
  /** Last 30 days, oldest first, zero-filled. */
  clicks_by_day: DailyClicks[]
}

/** Paging parameters. */
export interface PageParams {
  /** Page size, 1 to 100. */
  limit: number
  /** Links to skip. */
  offset: number
}
