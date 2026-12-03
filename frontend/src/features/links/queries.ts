/**
 * Server-state hooks for links (**Hooks** and **Observer** patterns).
 *
 * Components subscribe to TanStack Query caches; mutations invalidate the
 * affected keys and every subscriber re-renders with fresh data.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type ApiError } from '../../api/client'
import type { Link, LinkCreate, PageParams } from '../../api/types'

/** Query key factory, so keys are built in one place. */
export const linkKeys = {
  all: ['links'] as const,
  list: (page: PageParams) => ['links', 'list', page] as const,
  stats: (code: string) => ['links', 'stats', code] as const,
}

/**
 * Create a link and refresh every link query.
 *
 * @returns The mutation.
 */
export function useCreateLink() {
  const client = useQueryClient()
  return useMutation<Link, ApiError, LinkCreate>({
    mutationFn: api.createLink,
    onSuccess: () => client.invalidateQueries({ queryKey: linkKeys.all }),
  })
}

/**
 * Read one page of links, keeping the previous page visible while the next loads.
 *
 * @param page - Paging parameters.
 * @returns The query.
 */
export function useLinks(page: PageParams) {
  return useQuery({
    queryKey: linkKeys.list(page),
    queryFn: () => api.listLinks(page),
    placeholderData: keepPreviousData,
  })
}

/**
 * Read a link's analytics.
 *
 * @param code - Short code.
 * @returns The query.
 */
export function useLinkStats(code: string) {
  return useQuery({ queryKey: linkKeys.stats(code), queryFn: () => api.getStats(code) })
}

/**
 * Delete a link and refresh every link query.
 *
 * @returns The mutation.
 */
export function useDeleteLink() {
  const client = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: api.deleteLink,
    onSuccess: () => client.invalidateQueries({ queryKey: linkKeys.all }),
  })
}
