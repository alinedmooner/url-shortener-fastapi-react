/**
 * Display helpers for links.
 */
import type { Link } from '../../api/types'

/** Lifecycle state shown in the table. */
export type LinkStatus = 'Active' | 'Expired' | 'Disabled'

/**
 * Extract the host of a URL for compact display.
 *
 * @param url - Absolute URL.
 * @returns The host, or the input when it cannot be parsed.
 */
export function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

/**
 * Work out whether a link still redirects.
 *
 * @param link - The link.
 * @param now - Reference instant, injectable for tests.
 * @returns The link's status.
 */
export function statusOf(link: Link, now: Date = new Date()): LinkStatus {
  if (!link.is_active) return 'Disabled'
  if (link.expires_at && new Date(link.expires_at) <= now) return 'Expired'
  return 'Active'
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/**
 * Format an instant as a short date, e.g. "1 Dec 2026".
 *
 * @param iso - ISO instant.
 * @returns The formatted date.
 */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso))
}

/**
 * Format a UTC calendar day, e.g. "30 Nov".
 *
 * @param day - ISO date (YYYY-MM-DD).
 * @returns The formatted day.
 */
export function formatDay(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`))
}
