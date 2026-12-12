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
import { useCallback } from 'react'
import { toast } from 'sonner'

import { handleServerError } from '@/lib/handle-server-error'
import { queryKeys } from '@/lib/query-keys'

import { getUserProfile, updateUserProfile, updateUserSettings } from '../api'
import type {
  UserProfile,
  UpdateUserRequest,
  UpdateUserSettingsRequest,
} from '../types'

// ============================================================================
// Profile Hook
// ============================================================================

export function useProfile() {
  const queryClient = useQueryClient()

  const {
    data: profile = null,
    isLoading: loading,
    refetch,
  } = useQuery({
    queryKey: queryKeys.profile.detail(),
    queryFn: async () => {
      const response = await getUserProfile()
      if (response.success && response.data) {
        return response.data as UserProfile
      }
      handleServerError(response, i18next.t('Failed to load profile'))
      return null
    },
  })

  // Refresh the profile. A background refresh keeps the current data on
  // screen, so the page does not flash a loading state.
  const refreshProfile = useCallback(async () => {
    await refetch()
  }, [refetch])

  const fetchProfile = useCallback(async () => {
    await refetch()
  }, [refetch])

  // Update user profile
  const updateMutation = useMutation({
    mutationFn: (data: UpdateUserRequest) => updateUserProfile(data),
    onSuccess: async (response) => {
      if (response.success) {
        toast.success(i18next.t('Profile updated successfully'))
        await queryClient.invalidateQueries({
          queryKey: queryKeys.profile.all(),
        })
        return
      }
      handleServerError(response, i18next.t('Failed to update profile'))
    },
    onError: (error) => {
      handleServerError(error, i18next.t('Failed to update profile'))
    },
  })

  const updateProfile = useCallback(
    async (data: UpdateUserRequest): Promise<boolean> => {
      try {
        await updateMutation.mutateAsync(data)
        return true
      } catch {
        return false
      }
    },
    [updateMutation]
  )

  // Update user settings
  const settingsMutation = useMutation({
    mutationFn: (data: UpdateUserSettingsRequest) => updateUserSettings(data),
    onSuccess: async (response) => {
      if (response.success) {
        toast.success(i18next.t('Settings updated successfully'))
        await queryClient.invalidateQueries({
          queryKey: queryKeys.profile.all(),
        })
        return
      }
      handleServerError(response, i18next.t('Failed to update settings'))
    },
    onError: (error) => {
      handleServerError(error, i18next.t('Failed to update settings'))
    },
  })

  const updateSettings = useCallback(
    async (data: UpdateUserSettingsRequest): Promise<boolean> => {
      try {
        await settingsMutation.mutateAsync(data)
        return true
      } catch {
        return false
      }
    },
    [settingsMutation]
  )

  return {
    profile,
    loading,
    updating: updateMutation.isPending || settingsMutation.isPending,
    fetchProfile,
    refreshProfile,
    updateProfile,
    updateSettings,
  }
}
