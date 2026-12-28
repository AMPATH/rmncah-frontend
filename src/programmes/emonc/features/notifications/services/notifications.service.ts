
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

async function requestData<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await backendRequest<T>(path, init)
  return response.data
}

// The signed-in user's EmONC notifications.

interface ApiNotification {
  id: string
  type: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
  actionUrl: string | null
}

interface ApiNotificationPage {
  data: ApiNotification[]
  pagination: { total: number }
}

export type NotificationKind = 'module' | 'feedback' | 'support' | 'cohort' | 'other'

export interface EmoncNotification {
  id: string
  kind: NotificationKind
  title: string
  message: string
  read: boolean
  createdAt: string
  actionUrl: string | null
}

export function notificationKindOf(type: string): NotificationKind {
  if (type.startsWith('MODULE_')) return 'module'
  if (type.startsWith('FEEDBACK_')) return 'feedback'
  if (type.startsWith('SUPPORT_REQUEST_')) return 'support'

  if (
    type.includes('COHORT') ||
    type.startsWith('TRANSFER_') ||
    type === 'MENTEE_TRANSFERRED'
  ) {
    return 'cohort'
  }

  return 'other'
}

/**
 * Converts a backend notification action URL into a frontend route.
 *
 * Only internal EmONC paths are accepted. External URLs, query strings,
 * fragments, encoded paths and malformed paths are rejected.
 */
export function notificationPathOf(actionUrl: string | null): string | null {
  if (
    !actionUrl ||
    !/^\/emonc\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(actionUrl)
  ) {
    return null
  }

  const path = actionUrl.slice('/emonc'.length)

  // The backend's legacy plural route maps to the current frontend route.
  if (path === '/mentee/cohorts') {
    return '/mentee/cohort'
  }

  return path
}

export function toNotification(item: ApiNotification): EmoncNotification {
  return {
    id: item.id,
    kind: notificationKindOf(item.type),
    title: item.title,
    message: item.message,
    read: item.isRead,
    createdAt: item.createdAt,
    actionUrl: item.actionUrl ?? null,
  }
}

export async function getNotifications(limit = 20): Promise<EmoncNotification[]> {
  const page = await requestData<ApiNotificationPage>(
    `/emonc/notifications?page=1&limit=${limit}`,
  )

  return page.data.map(toNotification)
}

export async function getUnreadCount(): Promise<number> {
  const response = await requestData<{ unreadCount: number }>(
    '/emonc/notifications/unread-count',
  )

  return response.unreadCount
}

export async function markNotificationRead(id: string): Promise<void> {
  await requestData(
    `/emonc/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
  )
}

export async function markAllNotificationsRead(): Promise<void> {
  await requestData('/emonc/notifications/read-all', { method: 'PATCH' })
}

export async function deleteNotification(id: string): Promise<void> {
  await requestData(
    `/emonc/notifications/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

// "Today", "Yesterday", else the date.
export function formatWhen(date: string, now = new Date()): string {
  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return ''
  }

  const day = (value: Date) =>
    new Date(
      value.getFullYear(),
      value.getMonth(),
      value.getDate(),
    ).getTime()

  const days = Math.round((day(now) - day(parsed)) / 86_400_000)

  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'

  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}
