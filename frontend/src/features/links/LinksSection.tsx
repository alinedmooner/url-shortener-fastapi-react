/**
 * "Your links" section (container): paging, loading/empty/error states,
 * deletion with confirmation and the lazily loaded stats view.
 */
import { lazy, Suspense, useState } from 'react'
import type { Link } from '../../api/types'
import { useToast } from '../../app/toast'
import { Button, IconButton, Loader, SectionHeader } from '../../design-system'
import { useCopyLink } from '../../hooks/useCopyLink'
import { DeleteLinkDialog } from './DeleteLinkDialog'
import { LinksTable } from './LinksTable'
import { useDeleteLink, useLinks } from './queries'

const LinkStatsDialog = lazy(() => import('./LinkStatsDialog'))

/** Links per page. */
export const PAGE_SIZE = 20

/**
 * Render the section.
 *
 * @returns The section with its table.
 */
export function LinksSection() {
  const [offset, setOffset] = useState(0)
  const [toDelete, setToDelete] = useState<Link | null>(null)
  const [statsFor, setStatsFor] = useState<Link | null>(null)
  const links = useLinks({ limit: PAGE_SIZE, offset })
  const remove = useDeleteLink()
  const copy = useCopyLink()
  const toast = useToast()

  /**
   * Delete the confirmed link and report the outcome.
   *
   * @param link - The link to delete.
   */
  function confirmDelete(link: Link) {
    remove.mutate(link.code, {
      onSuccess: () => toast.show({ title: 'Link deleted.', tone: 'success' }),
      onError: (error) => toast.show({ title: error.message, tone: 'danger' }),
      onSettled: () => setToDelete(null),
    })
  }

  let body
  if (links.isPending) {
    body = <Loader size={24} label="Loading links" />
  } else if (links.isError) {
    body = (
      <div className="links__state">
        <p role="alert">{links.error.message}</p>
        <Button variant="secondary" onClick={() => void links.refetch()}>
          Try again
        </Button>
      </div>
    )
  } else if (links.data.total === 0) {
    body = <p className="links__state al-muted">No links yet. Shorten one above.</p>
  } else {
    const { items, total } = links.data
    const last = Math.min(offset + items.length, total)
    body = (
      <>
        <LinksTable caption="Your links">
          {items.map((link) => (
            <LinksTable.Row
              key={link.code}
              link={link}
              onCopy={(l) => void copy(l.short_url)}
              onStats={setStatsFor}
              onDelete={setToDelete}
            />
          ))}
        </LinksTable>
        <div className="links__pager">
          <span className="al-mono al-muted">
            {offset + 1}–{last} of {total}
          </span>
          <div className="al-cluster">
            <IconButton
              icon="arrow-left"
              size="sm"
              variant="secondary"
              label="Previous page"
              disabled={offset === 0}
              onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
            />
            <IconButton
              icon="arrow-right"
              size="sm"
              variant="secondary"
              label="Next page"
              disabled={last >= total}
              onClick={() => setOffset((o) => o + PAGE_SIZE)}
            />
          </div>
        </div>
      </>
    )
  }

  return (
    <SectionHeader
      index="02"
      label="Links"
      title="Your links"
      description="Every short link, newest first, with its visits."
      hairline
    >
      <div className="links">{body}</div>
      <DeleteLinkDialog
        link={toDelete}
        pending={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
      {statsFor ? (
        <Suspense fallback={<Loader size={24} label="Loading stats" />}>
          <LinkStatsDialog link={statsFor} onClose={() => setStatsFor(null)} />
        </Suspense>
      ) : null}
    </SectionHeader>
  )
}
