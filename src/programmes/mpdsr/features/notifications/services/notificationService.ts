import { apiGet, apiPatch } from '../../../api/apiClient';
import type { AppNotification } from '../types/notification.types';
import { USES_BACKEND } from '../../../config/dataSource';
import {
  getBackendNotifications,
  markAllBackendNotificationsRead,
  markBackendNotificationRead,
} from './backendNotifications';

export const NOTIFICATIONS_CHANGED_EVENT = 'mpdsr:notifications-changed';

function sentAt(notification: AppNotification): string {
  return notification.at ?? notification.date;
}

export async function getNotifications(recipientId: string): Promise<AppNotification[]> {
  if (!recipientId) {
    return [];
  }
  if (USES_BACKEND) return getBackendNotifications(recipientId);
  const notifications = await apiGet<AppNotification[]>('/notifications', { recipientId });
  return [...notifications].sort((a, b) => sentAt(b).localeCompare(sentAt(a)));
}

export async function markAsRead(notificationId: string): Promise<void> {
  if (USES_BACKEND) await markBackendNotificationRead(notificationId);
  else await apiPatch(`/notifications/${notificationId}`, { read: true });
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

export async function markAllAsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((notification) => !notification.read);
  if (USES_BACKEND) {
    if (unread.length > 0) await markAllBackendNotificationsRead();
  } else {
    await Promise.all(
      unread.map((notification) => apiPatch(`/notifications/${notification.id}`, { read: true }))
    );
  }
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}
