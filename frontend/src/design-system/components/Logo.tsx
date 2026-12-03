/**
 * The brand mark and lockup, drawn live so they follow `currentColor` and the theme.
 */
import type { CSSProperties, HTMLAttributes, SVGProps } from 'react'
import { cx } from './cx'

export interface LogoMarkProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** Frame size in px. Default 32. */
  size?: number
  /** Include the half-dot clear space. Default true. */
  frame?: boolean
}

/**
 * Render the mark: three equal dots on a 45° diagonal.
 *
 * @param props - See {@link LogoMarkProps}.
 * @returns The decorative SVG mark.
 */
export function LogoMark({ size = 32, frame = true, className, ...rest }: LogoMarkProps) {
  const o = frame ? 1 : 0.5
  return (
    <svg
      className={cx('al-logo__mark', className)}
      width={size}
      height={size}
      viewBox={frame ? '0 0 4 4' : '0 0 3 3'}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <circle cx={o} cy={o + 2} r=".5" fill="currentColor" />
      <circle cx={o + 1} cy={o + 1} r=".5" fill="currentColor" />
      <circle cx={o + 2} cy={o} r=".5" fill="currentColor" />
    </svg>
  )
}

export interface LogoProps extends HTMLAttributes<HTMLElement> {
  /** Mark frame size in px; the wordmark scales from it. Default 32. */
  size?: number
  /** Optional mono suffix, e.g. the product name. */
  small?: string
  /** Render as a link. */
  href?: string
}

/**
 * Render the lockup: mark plus the lowercase wordmark.
 *
 * @param props - See {@link LogoProps}.
 * @returns The lockup, named "Alined Labs" for assistive tech.
 */
export function Logo({ size = 32, small, href, className, style, ...rest }: LogoProps) {
  const vars = {
    '--logo-fs': `${Math.round(size * 0.73)}px`,
    '--logo-gap': `${Math.round(size * 0.31)}px`,
    ...style,
  } as CSSProperties
  const content = (
    <>
      <LogoMark size={size} />
      <span className="al-logo__word">
        <b>alined</b> labs
      </span>
      {small ? <span className="al-logo__small">{small}</span> : null}
    </>
  )
  return href ? (
    <a
      className={cx('al-logo', className)}
      href={href}
      aria-label="Alined Labs"
      style={vars}
      {...rest}
    >
      {content}
    </a>
  ) : (
    <span
      className={cx('al-logo', className)}
      role="img"
      aria-label="Alined Labs"
      style={vars}
      {...rest}
    >
      {content}
    </span>
  )
}
