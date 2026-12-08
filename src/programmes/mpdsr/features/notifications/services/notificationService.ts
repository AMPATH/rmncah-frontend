import type { AppNotification } from '../types/notification.types';
import {
  getBackendNotifications,
  getBackendUnreadCount,
  markAllBackendNotificationsRead,
  markBackendNotificationRead,
} from './backendNotifications';

export const NOTIFICATIONS_CHANGED_EVENT = 'mpdsr:notifications-changed';

export async function getNotifications(recipientId: string): Promise<AppNotification[]> {
  if (!recipientId) {
    return [];
  }
  return getBackendNotifications(recipientId);
}

// The number on the bell. Cheap: the backend counts, so the full list isn't loaded on every page.
export async function getUnreadCount(recipientId: string): Promise<number> {
  if (!recipientId) {
    return 0;
  }
  return getBackendUnreadCount();
}

export async function markAsRead(notificationId: string): Promise<void> {
  await markBackendNotificationRead(notificationId);
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

export async function markAllAsRead(notifications: AppNotification[]): Promise<void> {
  if (notifications.some((notification) => !notification.read)) await markAllBackendNotificationsRead();
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}
