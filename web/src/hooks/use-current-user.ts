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
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { getSelf } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { useAuthStore } from '@/stores/auth-store'

/**
 * The signed-in user.
 *
 * The auth store already holds the user, because it comes with the token
 * bundle the server hands out on sign-in. The query below is the fallback
 * for the moments the bundle is not there: a reload that restores the
 * session from a refresh cookie, or a page opened before the bundle
 * arrived.
 *
 * The query is kept in step with the store, so a mutation that changes the
 * balance refreshes both.
 */
export function useCurrentUser<T = unknown>() {
  const queryClient = useQueryClient()
  const storedUser = useAuthStore((state) => state.auth.user)
  const setStoredUser = useAuthStore((state) => state.auth.setUser)

  const { data, isFetching } = useQuery({
    queryKey: queryKeys.user.self(),
    queryFn: async () => {
      const response = await getSelf()
      if (response.success && response.data) {
        const user = response.data as T
        // The store is the source of truth for the signed-in user, so the
        // answer goes there and the query reads it back.
        setStoredUser(response.data as never)
        return user
      }
      return null
    },
    // The bundle carries the user, so the request only happens when it is
    // missing.
    enabled: !storedUser,
    staleTime: 60 * 1000,
  })

  const user = (storedUser ?? data) as T | undefined

  /** Refreshes the user, after a change that affects the balance. */
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.user.self() })
  }

  return {
    user,
    loading: !user && isFetching,
    refresh,
  }
}
