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
/**
 * The query keys the application uses.
 *
 * Every useQuery and useMutation names its key here instead of writing the
 * literal inline. That way a key is defined once, and invalidating it reaches
 * every query that shares it: a literal written in eight places only
 * invalidates the one that happens to match the whole array exactly.
 *
 * The shape of each key is a list, so a prefix can be invalidated as a group.
 * For example, invalidating queryKeys.taskPlugin.all() refreshes the plugin
 * list, the plugin detail and the plugin options at once.
 */

export const queryKeys = {
  status: {
    all: () => ['status'] as const,
  },

  channel: {
    all: () => ['channels'] as const,
    list: () => ['channels'] as const,
    detail: (id: number | string) => ['channels', 'detail', id] as const,
    models: (id: number | string) => ['channels', 'models', id] as const,
    key: (id: number | string) => ['channels', 'key', id] as const,
  },

  group: {
    all: () => ['groups'] as const,
    userGroups: () => ['user-groups'] as const,
  },

  systemOption: {
    all: () => ['system-options'] as const,
  },

  taskPlugin: {
    all: () => ['task-plugins'] as const,
    detail: (key: string) => ['task-plugins', key] as const,
    versions: (key: string) => ['task-plugin-versions', key] as const,
    options: () => ['task-plugin-options'] as const,
    marketplace: () => ['task-plugin-marketplace'] as const,
    marketplaceSources: () => ['task-plugin-marketplace-sources'] as const,
  },

  log: {
    all: () => ['logs'] as const,
    stats: () => ['usage-logs-stats'] as const,
    artifacts: (taskId: string) =>
      ['usage-logs', 'task-artifacts', taskId] as const,
  },

  pricing: {
    all: () => ['pricing'] as const,
    models: () => ['pricing', 'models'] as const,
  },

  deployment: {
    all: () => ['deployment-details'] as const,
  },

  systemInfo: {
    all: () => ['system-info'] as const,
    instances: () => ['system-info', 'instances'] as const,
    tasks: () => ['system-info', 'tasks'] as const,
  },

  setup: {
    status: () => ['setup-status'] as const,
  },

  security: {
    all: () => ['security'] as const,
    accessTokens: () => ['security', 'access-tokens'] as const,
    accessTokenList: (userId: number | string) =>
      ['security', 'access-tokens', 'list', userId] as const,
  },

  user: {
    all: () => ['users'] as const,
    self: () => ['users', 'self'] as const,
    detail: (id: number | string) => ['users', 'detail', id] as const,
    bindings: () => ['user-bindings'] as const,
  },

  key: {
    all: () => ['api-keys'] as const,
    list: () => ['api-keys', 'list'] as const,
  },

  wallet: {
    all: () => ['wallet'] as const,
    topupInfo: () => ['wallet', 'topup-info'] as const,
    affiliate: () => ['wallet', 'affiliate'] as const,
    billingHistory: () => ['wallet', 'billing-history'] as const,
    subscriptions: () => ['wallet', 'subscriptions'] as const,
    plans: () => ['wallet', 'plans'] as const,
  },

  profile: {
    all: () => ['profile'] as const,
    detail: () => ['profile', 'detail'] as const,
  },

  home: {
    all: () => ['home'] as const,
    content: () => ['home', 'content'] as const,
  },
} as const

/** The keys used by the node sync bridge, invalidated after every mutation. */
export const nodeSyncKey = ['node-sync'] as const
