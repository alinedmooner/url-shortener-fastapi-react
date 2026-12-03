/**
 * Lucide line icon at 1.5px stroke, drawn in `currentColor`.
 */
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChartColumn,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  ExternalLink,
  Link,
  Moon,
  Plus,
  Sun,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { SVGProps } from 'react'

/** Icons available to the app, by Lucide kebab-case name. */
const REGISTRY = {
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'arrow-up-right': ArrowUpRight,
  'chart-column': ChartColumn,
  check: Check,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  copy: Copy,
  'external-link': ExternalLink,
  link: Link,
  moon: Moon,
  plus: Plus,
  sun: Sun,
  'trash-2': Trash2,
  'triangle-alert': TriangleAlert,
  x: X,
} satisfies Record<string, LucideIcon>

/** Name of a registered icon. Add the import above to use a new one. */
export type IconName = keyof typeof REGISTRY

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** Registered Lucide name, e.g. `arrow-up-right` (the brand arrow). */
  name: IconName
  /** 12 / 16 / 20 / 24 / 32. Default 16. */
  size?: number
  /** Default 1.5, the system stroke. */
  strokeWidth?: number
  /** Accessible name; omit for decorative icons. */
  title?: string
}

/**
 * Render an icon.
 *
 * @param props - See {@link IconProps}.
 * @returns The SVG icon, hidden from assistive tech unless `title` is set.
 */
export function Icon({ name, size = 16, strokeWidth = 1.5, className, title, ...rest }: IconProps) {
  const Glyph = REGISTRY[name]
  return (
    <Glyph
      className={['al-icon', className].filter(Boolean).join(' ')}
      size={size}
      strokeWidth={strokeWidth}
      absoluteStrokeWidth={false}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? 'img' : undefined}
      data-icon={name}
      {...rest}
    />
  )
}
