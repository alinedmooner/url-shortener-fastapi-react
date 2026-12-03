/**
 * The only loading indicator: the mark, its three dots lighting in sequence.
 */
import type { SVGProps } from 'react'
import { cx } from './cx'

export interface LoaderProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** Pixel size of the square. Default 16. */
  size?: number
  /** Accessible name. Default "Loading". */
  label?: string
}

/**
 * Render the animated mark.
 *
 * @param props - See {@link LoaderProps}.
 * @returns An SVG with `role="status"`.
 */
export function Loader({ size = 16, label = 'Loading', className, ...rest }: LoaderProps) {
  return (
    <svg
      className={cx('al-loader', className)}
      role="status"
      aria-label={label}
      width={size}
      height={size}
      viewBox="0 0 4 4"
      {...rest}
    >
      <circle className="al-loader__dot" cx="1" cy="3" r=".5" fill="currentColor" />
      <circle
        className="al-loader__dot"
        cx="2"
        cy="2"
        r=".5"
        fill="currentColor"
        style={{ animationDelay: '.15s' }}
      />
      <circle
        className="al-loader__dot"
        cx="3"
        cy="1"
        r=".5"
        fill="currentColor"
        style={{ animationDelay: '.3s' }}
      />
    </svg>
  )
}
