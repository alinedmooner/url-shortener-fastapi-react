/**
 * Primary action control. One ink primary per view; secondary/ghost for the rest.
 */
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'
import { Loader } from './Loader'

type NativeProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement> & AnchorHTMLAttributes<HTMLAnchorElement>,
  'type' | 'children'
>

export interface ButtonProps extends NativeProps {
  /** primary = ink fill; secondary = hairline; ghost = text only; link = inline with arrow. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'link'
  /** 32 / 40 / 48px tall. Default md. */
  size?: 'sm' | 'md' | 'lg'
  /** Optional icon. */
  icon?: IconName
  /** Default left; use right with `arrow-right` for forward actions. */
  iconPosition?: 'left' | 'right'
  /** Swaps the icon for the Loader and disables the button. */
  loading?: boolean
  /** Stretch to the container. */
  fullWidth?: boolean
  /** Renders an `<a>` instead of a `<button>`. */
  href?: string
  /** Default `button`, so forms are only submitted on purpose. */
  type?: 'button' | 'submit' | 'reset'
  /** Label in sentence case, verb first. */
  children: ReactNode
}

/**
 * Render a button, or a link styled as one when `href` is set.
 *
 * @param props - See {@link ButtonProps}.
 * @returns The control.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  href,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const cls = cx(
    'al-btn',
    `al-btn--${variant}`,
    size !== 'md' && `al-btn--${size}`,
    fullWidth && 'al-btn--full',
    loading && 'al-btn--loading',
    className,
  )
  const iconSize = size === 'lg' ? 18 : 16
  const lead = loading ? (
    <Loader size={16} />
  ) : icon && iconPosition === 'left' ? (
    <Icon name={icon} size={iconSize} className="al-icon--lead" />
  ) : null
  const trail =
    !loading && icon && iconPosition === 'right' ? (
      <Icon name={icon} size={iconSize} className="al-icon--trail" />
    ) : null
  const content = (
    <>
      {lead}
      <span className="al-btn__label">{children}</span>
      {trail}
    </>
  )
  if (href && !disabled) {
    return (
      <a className={cls} href={href} aria-busy={loading || undefined} {...rest}>
        {content}
      </a>
    )
  }
  return (
    <button
      className={cls}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  )
}
