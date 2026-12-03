/**
 * App-wide notifications (**Provider** pattern).
 *
 * Components call `useToast().show(...)`; the provider owns the queue and
 * renders it in the design system's polite live region.
 */
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react'
import { Toast, ToastRegion, type ToastTone } from '../design-system'

/** What a caller can show. */
export interface ToastOptions {
  /** Main line, a full sentence. */
  title: string
  /** Optional second line. */
  description?: string
  /** Default neutral. */
  tone?: ToastTone
}

interface ToastContextValue {
  /** Queue a toast. */
  show: (options: ToastOptions) => void
}

interface QueuedToast extends ToastOptions {
  id: number
}

const ToastContext = createContext<ToastContextValue | null>(null)
let nextId = 0

/**
 * Provide `show()` to the tree and render queued toasts.
 *
 * @param props - Provider props.
 * @param props.children - The application.
 * @returns The provider and its live region.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<QueuedToast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((queue) => queue.filter((t) => t.id !== id))
  }, [])

  const show = useCallback((options: ToastOptions) => {
    nextId += 1
    const id = nextId
    setToasts((queue) => [...queue.slice(-2), { ...options, id }])
  }, [])

  const value = useMemo(() => ({ show }), [show])
  return (
    <ToastContext value={value}>
      {children}
      <ToastRegion>
        {toasts.map((t) => (
          <Toast
            key={t.id}
            title={t.title}
            description={t.description}
            tone={t.tone}
            onDismiss={() => dismiss(t.id)}
          />
        ))}
      </ToastRegion>
    </ToastContext>
  )
}

/**
 * Read the toast context.
 *
 * @returns The `show` function.
 * @throws {Error} When used outside {@link ToastProvider}.
 */
export function useToast(): ToastContextValue {
  const value = use(ToastContext)
  if (!value) throw new Error('useToast must be used inside <ToastProvider>')
  return value
}
