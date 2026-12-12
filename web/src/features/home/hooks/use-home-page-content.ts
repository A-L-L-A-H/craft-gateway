/*
Copyright (C) 2023-2026 A-L-L-A-H
CRAFT — GATEWAY — E-ISP

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

See NOTICE for the origin of this project.
*/
import { useQuery } from '@tanstack/react-query'
import i18next from 'i18next'
import { useEffect, useMemo } from 'react'

import { isHttpUrl } from '@/lib/content-format'
import { handleServerError } from '@/lib/handle-server-error'
import { queryKeys } from '@/lib/query-keys'

import { getHomePageContent } from '../api'
import type { HomePageContentResult } from '../types'

const STORAGE_KEY = 'home_page_content'

/** Read the last known content so the page can render before the fetch ends. */
function readCachedContent(): string {
  try {
    if (typeof window === 'undefined') return ''
    return window.localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

/** Keep the cached copy in step with what the server returned. */
function writeCachedContent(content: string): void {
  try {
    if (typeof window === 'undefined') return
    if (content) {
      window.localStorage.setItem(STORAGE_KEY, content)
    } else {
      window.localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // A full or unavailable storage must not break the page.
  }
}

/**
 * Hook to load and manage custom home page content
 * Supports both Markdown/HTML content and iframe URLs
 */
export function useHomePageContent(): HomePageContentResult {
  const { data, isFetched } = useQuery({
    queryKey: queryKeys.home.content(),
    queryFn: async () => {
      try {
        const response = await getHomePageContent()
        const { success, data: content } = response

        if (success && content) {
          writeCachedContent(content)
          return content
        }
        // Clear content if API returns empty
        writeCachedContent('')
        return ''
      } catch (error) {
        handleServerError(error, i18next.t('Failed to load home page content'))
        throw error
      }
    },
    // The cached copy renders immediately; the fetch replaces it.
    //
    // `initialData` alone is not enough: React Query treats initial data as
    // fresh, so with the default staleTime it never issues the request and
    // `isFetched` stays false — the page hung on "Loading..." forever.
    // `initialDataUpdatedAt: 0` marks the seed as old, and `staleTime: 0`
    // makes the very first render go to the server.
    initialData: readCachedContent,
    initialDataUpdatedAt: 0,
    staleTime: 0,
  })

  const content = data ?? ''
  const isUrl = useMemo(() => isHttpUrl(content), [content])

  // The cache only holds the last known content, so it is dropped once the
  // server has answered and the value no longer comes from the cache.
  useEffect(() => {
    if (!isFetched) return
    writeCachedContent(content)
  }, [content, isFetched])

  return { content, isLoaded: isFetched, isUrl }
}
