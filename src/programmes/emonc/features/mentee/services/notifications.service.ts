import { requestData } from './mentee.service.ts'

// The signed-in user's EmONC notifications.

interface ApiNotification {
  id: string
  type: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
}

interface ApiNotificationPage {
  data: ApiNotification[]
  pagination: { total: number }
}

export type NotificationKind = 'module' | 'feedback' | 'support' | 'cohort' | 'other'

export interface MenteeNotification {
  id: string
  kind: NotificationKind
  title: string
  message: string
  read: boolean
  createdAt: string
}

export function notificationKindOf(type: string): NotificationKind {
  if (type.startsWith('MODULE_')) return 'module'
  if (type.startsWith('FEEDBACK_')) return 'feedback'
  if (type.startsWith('SUPPORT_REQUEST_')) return 'support'
  if (type.includes('COHORT') || type.startsWith('TRANSFER_') || type === 'MENTEE_TRANSFERRED') return 'cohort'
  return 'other'
}

export function toNotification(item: ApiNotification): MenteeNotification {
  return {
    id: item.id,
    kind: notificationKindOf(item.type),
    title: item.title,
    message: item.message,
    read: item.isRead,
    createdAt: item.createdAt,
  }
}

export async function getNotifications(limit = 20): Promise<MenteeNotification[]> {
  const page = await requestData<ApiNotificationPage>(`/emonc/notifications?page=1&limit=${limit}`)
  return page.data.map(toNotification)
}

export async function getUnreadCount(): Promise<number> {
  return (await requestData<{ unreadCount: number }>('/emonc/notifications/unread-count')).unreadCount
}

export async function markNotificationRead(id: string): Promise<void> {
  await requestData(`/emonc/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' })
}

export async function markAllNotificationsRead(): Promise<void> {
  await requestData('/emonc/notifications/read-all', { method: 'PATCH' })
}

export async function deleteNotification(id: string): Promise<void> {
  await requestData(`/emonc/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

// "Today", "Yesterday", else the date.
export function formatWhen(date: string, now = new Date()): string {
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  const days = Math.round((day(now) - day(parsed)) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
