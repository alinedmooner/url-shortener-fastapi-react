/**
 * Square icon-only button. `label` is required and becomes the accessible name.
 */
import type { ButtonHTMLAttributes } from 'react'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'
import { Loader } from './Loader'

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** Registered icon name. */
  icon: IconName
  /** Accessible name and native tooltip, e.g. "Copy link". */
  label: string
  /** Default ghost. */
  variant?: 'primary' | 'secondary' | 'ghost'
  /** 32 / 40 / 48px square. Default md. */
  size?: 'sm' | 'md' | 'lg'
  /** Shows the Loader and disables the button. */
  loading?: boolean
  /** Default `button`. */
  type?: 'button' | 'submit'
}

/**
 * Render an icon-only button.
 *
 * @param props - See {@link IconButtonProps}.
 * @returns The button.
 */
export function IconButton({
  icon,
  label,
  variant = 'ghost',
  size = 'md',
  disabled = false,
  loading = false,
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 20 : 18
  return (
    <button
      className={cx(
        'al-btn',
        'al-btn--icon',
        `al-btn--${variant}`,
        size !== 'md' && `al-btn--${size}`,
        className,
      )}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader size={iconSize} /> : <Icon name={icon} size={iconSize} />}
    </button>
  )
}
