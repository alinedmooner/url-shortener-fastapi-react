/**
 * The freshly created link with a copy action (presentational).
 */
import { Card, IconButton } from '../../design-system'
import type { Link } from '../../api/types'

/**
 * Render the result card.
 *
 * @param props - Result props.
 * @param props.link - The new link.
 * @param props.onCopy - Called with the short URL.
 * @returns The card.
 */
export function ShortenResult({ link, onCopy }: { link: Link; onCopy: (url: string) => void }) {
  return (
    <Card className="result" padding="sm" eyebrow="Your short link">
      <div className="result__row">
        <a className="result__url al-token" href={link.short_url} target="_blank" rel="noreferrer">
          {link.short_url}
        </a>
        <IconButton
          icon="copy"
          label="Copy link"
          variant="secondary"
          onClick={() => onCopy(link.short_url)}
        />
      </div>
      <p className="result__target al-token al-muted" title={link.target_url}>
        {link.target_url}
      </p>
    </Card>
  )
}
