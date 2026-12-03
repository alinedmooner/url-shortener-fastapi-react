/**
 * Render helper that wraps a component in the app providers with a fresh,
 * retry-free query client, so tests never share cache.
 */
import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Providers } from '../app/Providers'
import { createQueryClient } from '../app/queryClient'

/**
 * Render inside every app provider.
 *
 * @param ui - Element under test.
 * @returns Testing Library's render result.
 */
export function renderWithProviders(ui: ReactElement): RenderResult {
  const client = createQueryClient()
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0 }, mutations: { retry: false } })
  return render(<Providers client={client}>{ui}</Providers>)
}
