/**
 * Small status label. The text carries the meaning; colour only reinforces it.
 */
import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Hue. Default neutral. */
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
  /** Fill. Default soft. */
  variant?: 'soft' | 'solid' | 'outline'
  /** Default md. */
  size?: 'sm' | 'md'
  /** Leading status dot. */
  dot?: boolean
  /** Monospace label, for codes and numbers. */
  mono?: boolean
  /** Label. */
  children: ReactNode
}

/**
 * Render a badge.
 *
 * @param props - See {@link BadgeProps}.
 * @returns The badge.
 */
export function Badge({
  tone = 'neutral',
  variant = 'soft',
  size = 'md',
  dot = false,
  mono = false,
  children,
  className,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cx(
        'al-badge',
        `al-badge--${tone}`,
        `al-badge--${variant}`,
        size === 'sm' && 'al-badge--sm',
        mono && 'al-badge--mono',
        className,
      )}
      {...rest}
    >
      {dot ? <span className="al-badge__dot" aria-hidden="true" /> : null}
      <span className="al-badge__label">{children}</span>
    </span>
  )
}
