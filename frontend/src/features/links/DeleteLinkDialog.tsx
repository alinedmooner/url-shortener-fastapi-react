/**
 * Confirmation before deleting a link (presentational).
 */
import type { Link } from '../../api/types'
import { Button, Dialog } from '../../design-system'

interface DeleteLinkDialogProps {
  /** Link pending deletion, or null when closed. */
  link: Link | null
  /** Whether the deletion is in flight. */
  pending: boolean
  /** Confirm. */
  onConfirm: (link: Link) => void
  /** Dismiss without deleting. */
  onCancel: () => void
}

/**
 * Render the confirmation dialog.
 *
 * @param props - See {@link DeleteLinkDialogProps}.
 * @returns The dialog.
 */
export function DeleteLinkDialog({ link, pending, onConfirm, onCancel }: DeleteLinkDialogProps) {
  return (
    <Dialog
      open={link !== null}
      onClose={onCancel}
      size="sm"
      title="Delete this link?"
      description="The short link stops working and its click history is removed. This cannot be undone."
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button loading={pending} onClick={() => link && onConfirm(link)}>
            Delete link
          </Button>
        </>
      }
    >
      {link ? <p className="al-mono al-token">{link.short_url}</p> : null}
    </Dialog>
  )
}
