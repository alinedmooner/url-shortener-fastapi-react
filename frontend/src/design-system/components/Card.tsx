/**
 * Hairline card: paper surface, 1px border, 12px radius.
 */
import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Element to render. Default `div`. */
  as?: 'div' | 'section' | 'article'
  /** Inner padding. Default md (24px). */
  padding?: 'none' | 'sm' | 'md' | 'lg'
  /** Mono label above the title. */
  eyebrow?: ReactNode
  /** Card title. */
  title?: ReactNode
  /** Supporting text. */
  description?: ReactNode
  /** Footer row. */
  footer?: ReactNode
}

/**
 * Render a card.
 *
 * @param props - See {@link CardProps}.
 * @returns The card.
 */
export function Card({
  as: Tag = 'div',
  padding = 'md',
  eyebrow,
  title,
  description,
  footer,
  children,
  className,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx('al-card', padding !== 'md' && `al-card--pad-${padding}`, className)}
      {...rest}
    >
      <div className="al-card__body">
        {eyebrow ? (
          <div className="al-card__head">
            <span className="al-card__eyebrow">{eyebrow}</span>
          </div>
        ) : null}
        {title ? <div className="al-card__title">{title}</div> : null}
        {description ? <div className="al-card__desc">{description}</div> : null}
        {children}
      </div>
      {footer ? <div className="al-card__footer">{footer}</div> : null}
    </Tag>
  )
}
