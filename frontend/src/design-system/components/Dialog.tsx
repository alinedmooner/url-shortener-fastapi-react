/**
 * Modal dialog in a portal: traps Tab, closes on Escape and overlay click,
 * and returns focus to the element that opened it.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'
import { IconButton } from './IconButton'

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

export interface DialogProps {
  /** Whether the dialog is shown. */
  open: boolean
  /** Called on Escape, overlay click or the close button. */
  onClose: () => void
  /** Accessible title. */
  title: ReactNode
  /** Accessible description under the title. */
  description?: ReactNode
  /** Width preset. Default md. */
  size?: 'sm' | 'md' | 'lg'
  /** Actions, primary last. */
  footer?: ReactNode
  /** Body content. */
  children?: ReactNode
}

/**
 * Render a modal dialog.
 *
 * @param props - See {@link DialogProps}.
 * @returns The portal, or null while closed.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDivElement>(null)
  const baseId = useId()
  const titleId = `${baseId}-title`
  const descId = `${baseId}-desc`

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !ref.current) return
      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) {
        event.preventDefault()
        return
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === ref.current)
      ) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const el = ref.current
    ;(el?.querySelector<HTMLElement>(FOCUSABLE) ?? el)?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      opener?.focus()
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    // Overlay click is a pointer shortcut; Escape and the close button are the keyboard paths.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="al-dialog__overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cx('al-dialog', size !== 'md' && `al-dialog--${size}`)}
      >
        <div className="al-dialog__head">
          <div>
            <div className="al-dialog__title" id={titleId}>
              {title}
            </div>
            {description ? (
              <div className="al-dialog__desc" id={descId}>
                {description}
              </div>
            ) : null}
          </div>
          <IconButton icon="x" label="Close" size="sm" onClick={onClose} />
        </div>
        <div className="al-dialog__body">{children}</div>
        {footer ? <div className="al-dialog__foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
