/**
 * Copy text to the clipboard and report the outcome with a toast.
 */
import { useCallback } from 'react'
import { useToast } from '../app/toast'

/**
 * Build a copy handler.
 *
 * `navigator.clipboard` needs a secure context (HTTPS or localhost); failures
 * are reported instead of thrown.
 *
 * @returns `copy(text)`, resolving to whether the copy succeeded.
 */
export function useCopyLink(): (text: string) => Promise<boolean> {
  const toast = useToast()
  return useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        toast.show({ title: 'Link copied.', tone: 'success' })
        return true
      } catch {
        toast.show({
          title: 'Copy failed.',
          description: 'Select the link and copy it manually.',
          tone: 'danger',
        })
        return false
      }
    },
    [toast],
  )
}
