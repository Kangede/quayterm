import type { Host } from '../types'

// Legacy and never-connected hosts follow successful connections.
export function recentHosts(hosts: Host[]) {
  return [...hosts].sort(
    (a, b) =>
      (b.lastConnectedAt || 0) - (a.lastConnectedAt || 0) ||
      b.createdAt - a.createdAt ||
      a.name.localeCompare(b.name, 'zh-CN', { numeric: true }) ||
      a.id.localeCompare(b.id)
  )
}
