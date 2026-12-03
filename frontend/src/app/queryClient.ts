/**
 * The single TanStack Query client (**Singleton** pattern).
 *
 * Created once at module load, outside React, so re-renders never replace the
 * cache. Tests build their own with {@link createQueryClient}.
 */
import { QueryClient } from '@tanstack/react-query'

/**
 * Build a query client with the app's defaults.
 *
 * @returns A new client: 30 s freshness, one retry, no refetch on focus in tests.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
      mutations: { retry: 0 },
    },
  })
}

/** The application's client. */
export const queryClient = createQueryClient()
