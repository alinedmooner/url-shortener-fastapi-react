/**
 * Composes every app-wide provider in one place.
 */
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { queryClient as defaultClient } from './queryClient'
import { ThemeProvider } from './theme'
import { ToastProvider } from './toast'

/**
 * Wrap the tree in server-state, theme and toast providers.
 *
 * @param props - Provider props.
 * @param props.children - The application.
 * @param props.client - Query client; tests pass a fresh one.
 * @returns The composed providers.
 */
export function Providers({
  children,
  client = defaultClient,
}: {
  children: ReactNode
  client?: QueryClient
}) {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
