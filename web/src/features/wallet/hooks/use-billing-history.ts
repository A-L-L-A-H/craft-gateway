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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import i18next from 'i18next'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'

import { useIsAdmin } from '@/hooks/use-admin'
import { useDebounce } from '@/hooks/use-debounce'
import { handleServerError } from '@/lib/handle-server-error'
import { queryKeys } from '@/lib/query-keys'

import {
  getUserBillingHistory,
  getAllBillingHistory,
  completeOrder,
  isApiSuccess,
} from '../api'
import type { TopupRecord } from '../types'

// ============================================================================
// Billing History Hook
// ============================================================================

interface UseBillingHistoryOptions {
  /** Initial page number */
  initialPage?: number
  /** Initial page size */
  initialPageSize?: number
}

export function useBillingHistory(options: UseBillingHistoryOptions = {}) {
  const { initialPage = 1, initialPageSize = 10 } = options
  const isAdmin = useIsAdmin()

  const queryClient = useQueryClient()
  const [page, setPage] = useState(initialPage)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [keyword, setKeyword] = useState('')
  const debouncedKeyword = useDebounce(keyword)

  const {
    data,
    isFetching: loading,
    refetch,
  } = useQuery({
    queryKey: [
      ...queryKeys.wallet.billingHistory(),
      page,
      pageSize,
      debouncedKeyword,
    ],
    queryFn: async () => {
      const response = isAdmin
        ? await getAllBillingHistory(page, pageSize, debouncedKeyword)
        : await getUserBillingHistory(page, pageSize, debouncedKeyword)

      if (isApiSuccess(response) && response.data) {
        return {
          records: (response.data.items || []) as TopupRecord[],
          total: response.data.total || 0,
        }
      }
      handleServerError(response, i18next.t('Failed to load billing history'))
      return { records: [] as TopupRecord[], total: 0 }
    },
    // The list follows the page, so it refetches when the page changes.
    placeholderData: (previous) => previous,
  })

  const records = data?.records ?? []
  const total = data?.total ?? 0

  /**
   * Complete a pending order (admin only)
   */
  const completeMutation = useMutation({
    mutationFn: (tradeNo: string) => completeOrder({ trade_no: tradeNo }),
    onSuccess: async (response) => {
      if (isApiSuccess(response)) {
        toast.success(i18next.t('Order completed successfully'))
        await queryClient.invalidateQueries({
          queryKey: queryKeys.wallet.billingHistory(),
        })
        return
      }
      handleServerError(response, i18next.t('Failed to complete order'))
    },
    onError: (error) => {
      handleServerError(error, i18next.t('Failed to complete order'))
    },
  })

  const handleCompleteOrder = useCallback(
    async (tradeNo: string) => {
      if (!isAdmin) {
        toast.error(i18next.t('Admin access required'))
        return false
      }
      try {
        await completeMutation.mutateAsync(tradeNo)
        return true
      } catch {
        return false
      }
    },
    [isAdmin, completeMutation]
  )

  /**
   * Change page
   */
  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage)
  }, [])

  /**
   * Change page size
   */
  const handlePageSizeChange = useCallback((newPageSize: number) => {
    setPageSize(newPageSize)
    setPage(1) // Reset to first page when changing page size
  }, [])

  /**
   * Search by keyword
   */
  const handleSearch = useCallback((newKeyword: string) => {
    setKeyword(newKeyword)
    setPage(1) // Reset to first page when searching
  }, [])

  return {
    records,
    total,
    page,
    pageSize,
    keyword,
    loading,
    completing: completeMutation.isPending,
    isAdmin,
    handlePageChange,
    handlePageSizeChange,
    handleSearch,
    handleCompleteOrder,
    refresh: refetch,
  }
}
