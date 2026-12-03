/**
 * The section device: hairline, mono index and title. Children render under it.
 */
import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export interface SectionHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Mono index, e.g. "01". */
  index?: string
  /** Mono label next to the index, e.g. "Links". */
  label?: string
  /** Section title (an `h2`). */
  title?: ReactNode
  /** One sentence under the title. */
  description?: ReactNode
  /** Action aligned to the far column. */
  action?: ReactNode
  /** Default md. */
  size?: 'sm' | 'md' | 'lg'
  /** Draw the top hairline. */
  hairline?: boolean
}

/**
 * Render a section with its header.
 *
 * @param props - See {@link SectionHeaderProps}.
 * @returns The section element.
 */
export function SectionHeader({
  index,
  label,
  title,
  description,
  action,
  size = 'md',
  hairline = false,
  children,
  className,
  ...rest
}: SectionHeaderProps) {
  return (
    <section
      className={cx(
        'al-section',
        size !== 'md' && `al-section--${size}`,
        hairline && 'al-section--hairline',
        className,
      )}
      {...rest}
    >
      {index || label ? (
        <div className="al-section__index">
          {index ? <b>{index}</b> : null}
          {label ? <span className="al-section__label">{label}</span> : null}
        </div>
      ) : null}
      <div className="al-section__main">
        {title ? <h2 className="al-section__title">{title}</h2> : null}
        {description ? <p className="al-section__desc">{description}</p> : null}
        {children}
      </div>
      {action ? <div className="al-section__action">{action}</div> : null}
    </section>
  )
}
