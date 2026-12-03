/**
 * Text field with label, helper and inline error, linked by `aria-describedby`.
 */
import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'> {
  /** Visible label. Every field has one. */
  label: string
  /** Appends "Optional"; required is the default and is not starred. */
  optional?: boolean
  /** Hint under the field. */
  helper?: ReactNode
  /** Error message; replaces the helper and is announced. */
  error?: ReactNode
  /** 32 / 40 / 48px tall. Default md. */
  size?: 'sm' | 'md' | 'lg'
  /** Leading icon name or node. */
  prefix?: IconName | ReactNode
  /** Trailing icon name or node. */
  suffix?: IconName | ReactNode
}

/**
 * Render an affix slot.
 *
 * @param affix - Icon name or node.
 * @returns The affix element, or null.
 */
function Affix({ affix }: { affix: IconName | ReactNode }) {
  if (affix == null) return null
  return (
    <span className="al-control__affix">
      {typeof affix === 'string' ? <Icon name={affix as IconName} size={16} /> : affix}
    </span>
  )
}

/**
 * Render a labelled text input.
 *
 * @param props - See {@link InputProps}.
 * @returns The field.
 */
export function Input({
  label,
  optional = false,
  helper,
  error,
  size = 'md',
  prefix,
  suffix,
  disabled = false,
  id,
  className,
  style,
  ...rest
}: InputProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const helpId = `${fieldId}-help`
  const described = error || helper ? helpId : undefined
  return (
    <div className={cx('al-field', className)} style={style}>
      <label className="al-field__label" htmlFor={fieldId}>
        {label}
        {optional ? <small>Optional</small> : null}
      </label>
      <div
        className={cx(
          'al-control',
          size !== 'md' && `al-control--${size}`,
          Boolean(error) && 'al-control--error',
          disabled && 'al-control--disabled',
        )}
      >
        <Affix affix={prefix} />
        <input
          id={fieldId}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          {...rest}
        />
        <Affix affix={suffix} />
      </div>
      {error ? (
        <div id={helpId} className="al-field__help al-field__help--error" role="alert">
          {error}
        </div>
      ) : helper ? (
        <div id={helpId} className="al-field__help">
          {helper}
        </div>
      ) : null}
    </div>
  )
}
