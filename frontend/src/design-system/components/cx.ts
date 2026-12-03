/**
 * Join class names, skipping falsy values.
 *
 * @param parts - Class names or falsy placeholders.
 * @returns A space-separated class string.
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
