/**
 * Inverse-surface notification, stacked inside a {@link ToastRegion}.
 */
import { useEffect, type ReactNode } from 'react'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'

/** Tone of a toast; it picks the leading icon. */
export type ToastTone = 'neutral' | 'success' | 'warning' | 'danger'

const ICONS: Record<ToastTone, IconName | null> = {
  neutral: null,
  success: 'circle-check',
  warning: 'triangle-alert',
  danger: 'circle-alert',
}

export interface ToastProps {
  /** Main line, a full sentence. */
  title: ReactNode
  /** Optional second line. */
  description?: ReactNode
  /** Default neutral. */
  tone?: ToastTone
  /** Called by the close button and after `duration`. */
  onDismiss?: () => void
  /** Auto-dismiss delay in ms; 0 keeps the toast. Default 5000. */
  duration?: number
}

/**
 * Render a toast that dismisses itself after `duration`.
 *
 * @param props - See {@link ToastProps}.
 * @returns The toast.
 */
export function Toast({
  title,
  description,
  tone = 'neutral',
  onDismiss,
  duration = 5000,
}: ToastProps) {
  useEffect(() => {
    if (!onDismiss || !duration) return
    const timer = setTimeout(onDismiss, duration)
    return () => clearTimeout(timer)
  }, [onDismiss, duration])
  const icon = ICONS[tone]
  return (
    <div
      className={cx('al-toast', `al-toast--${tone}`, !icon && 'al-toast--no-icon')}
      role="status"
    >
      {icon ? (
        <span className="al-toast__icon">
          <Icon name={icon} size={18} />
        </span>
      ) : null}
      <div className="al-toast__text">
        <div className="al-toast__title">{title}</div>
        {description ? <div className="al-toast__desc">{description}</div> : null}
      </div>
      {onDismiss ? (
        <div className="al-toast__actions">
          <button
            type="button"
            className="al-toast__close"
            aria-label="Dismiss"
            onClick={onDismiss}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Fixed, polite live region that stacks toasts.
 *
 * @param props - Placement and the toasts to show.
 * @param props.position - Corner of the viewport. Default bottom-right.
 * @param props.children - Toast elements.
 * @returns The region.
 */
export function ToastRegion({
  position = 'bottom-right',
  children,
}: {
  position?: 'bottom-right' | 'bottom-left' | 'bottom-center' | 'top-right'
  children?: ReactNode
}) {
  return (
    <div className={cx('al-toast-region', `al-toast-region--${position}`)} aria-live="polite">
      {children}
    </div>
  )
}
