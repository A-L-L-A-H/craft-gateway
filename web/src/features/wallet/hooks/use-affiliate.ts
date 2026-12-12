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
import { useCallback, useMemo } from 'react'
import { toast } from 'sonner'

import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { getSelf } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { queryKeys } from '@/lib/query-keys'
import {
  getServerMessage,
  requireServerSuccess,
} from '@/lib/server-error-message'

import { getAffiliateCode, transferAffiliateQuota } from '../api'
import { generateAffiliateLink } from '../lib'

// ============================================================================
// Affiliate Hook
// ============================================================================

export function useAffiliate() {
  const queryClient = useQueryClient()
  const { copyToClipboard } = useCopyToClipboard()

  const {
    data: affiliateCode = '',
    isLoading: loading,
    refetch,
  } = useQuery({
    queryKey: queryKeys.wallet.affiliate(),
    queryFn: async () => {
      const response = requireServerSuccess(await getAffiliateCode())
      return response.success && response.data ? response.data : ''
    },
  })

  const affiliateLink = useMemo(
    () => (affiliateCode ? generateAffiliateLink(affiliateCode) : ''),
    [affiliateCode]
  )

  // Copy affiliate link
  const copyAffiliateLink = useCallback(() => {
    copyToClipboard(affiliateLink)
  }, [affiliateLink, copyToClipboard])

  // Transfer affiliate quota to balance
  const transferMutation = useMutation({
    mutationFn: (quota: number) => transferAffiliateQuota({ quota }),
    onSuccess: async (response) => {
      if (response.success) {
        toast.success(
          getServerMessage(response) || i18next.t('Transfer successful')
        )
        await getSelf()
        await queryClient.invalidateQueries({
          queryKey: queryKeys.wallet.all(),
        })
        return
      }
      handleServerError(response, i18next.t('Transfer failed'))
    },
    onError: (error) => {
      handleServerError(error, i18next.t('Transfer failed'))
    },
  })

  const transferQuota = useCallback(
    async (quota: number): Promise<boolean> => {
      try {
        await transferMutation.mutateAsync(quota)
        return true
      } catch {
        return false
      }
    },
    [transferMutation]
  )

  return {
    affiliateCode,
    affiliateLink,
    loading,
    transferring: transferMutation.isPending,
    copyAffiliateLink,
    transferQuota,
    refetch,
  }
}
