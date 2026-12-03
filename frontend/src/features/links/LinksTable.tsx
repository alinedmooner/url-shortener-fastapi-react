/**
 * Links table (**Compound Component** pattern).
 *
 * `LinksTable` owns the table structure; `LinksTable.Row` renders one link.
 * Both are presentational: actions are callbacks supplied by the container.
 *
 * @example
 * <LinksTable caption="Your links">
 *   {links.map((l) => <LinksTable.Row key={l.code} link={l} onCopy={…} onStats={…} onDelete={…} />)}
 * </LinksTable>
 */
import type { ReactNode } from 'react'
import type { Link } from '../../api/types'
import { Badge, IconButton } from '../../design-system'
import { formatDate, hostOf, statusOf } from './format'

const TONES = { Active: 'success', Expired: 'warning', Disabled: 'neutral' } as const

/**
 * Render the table frame.
 *
 * @param props - Table props.
 * @param props.caption - Accessible name, visually hidden.
 * @param props.children - Rows.
 * @returns The table.
 */
export function LinksTable({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className="links-table__scroll">
      <table className="links-table">
        <caption className="al-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Short link</th>
            <th scope="col">Destination</th>
            <th scope="col" className="links-table__num">
              Clicks
            </th>
            <th scope="col">Status</th>
            <th scope="col">Created</th>
            <th scope="col">
              <span className="al-visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

interface RowProps {
  /** The link to show. */
  link: Link
  /** Copy the short URL. */
  onCopy: (link: Link) => void
  /** Open the stats view. */
  onStats: (link: Link) => void
  /** Ask to delete. */
  onDelete: (link: Link) => void
}

/**
 * Render one link.
 *
 * @param props - See {@link RowProps}.
 * @returns The table row.
 */
function LinksTableRow({ link, onCopy, onStats, onDelete }: RowProps) {
  const status = statusOf(link)
  return (
    <tr>
      <td>
        <a
          className="links-table__code al-mono"
          href={link.short_url}
          target="_blank"
          rel="noreferrer"
        >
          {link.code}
        </a>
      </td>
      <td className="links-table__dest" title={link.target_url}>
        {hostOf(link.target_url)}
      </td>
      <td className="links-table__num al-mono">{link.click_count}</td>
      <td>
        <Badge tone={TONES[status]} size="sm" dot>
          {status}
        </Badge>
      </td>
      <td className="al-muted">{formatDate(link.created_at)}</td>
      <td>
        <div className="links-table__actions">
          <IconButton
            icon="copy"
            size="sm"
            label={`Copy ${link.code}`}
            onClick={() => onCopy(link)}
          />
          <IconButton
            icon="chart-column"
            size="sm"
            label={`Stats for ${link.code}`}
            onClick={() => onStats(link)}
          />
          <IconButton
            icon="trash-2"
            size="sm"
            label={`Delete ${link.code}`}
            onClick={() => onDelete(link)}
          />
        </div>
      </td>
    </tr>
  )
}

/** `LinksTable.Row`: the compound's row part. */
LinksTable.Row = LinksTableRow
