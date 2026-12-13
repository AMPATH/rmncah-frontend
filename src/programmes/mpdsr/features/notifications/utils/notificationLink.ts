import type { AppNotification } from '../types/notification.types';

// The page a notification opens. A PCN Coordinator can't open cases or recommendations: everything
// they are told about is escalated work, which they handle on Overdue and reassign.
export function notificationLink(notification: AppNotification, coordinator = false): string {
  if (coordinator) return '/actions/overdue';
  const record = notification.recommendationId;
  if (notification.category === 'review-needed') return `/issues/${record}/review`;
  if (notification.category === 'reviewed' || !/-R\d+$/.test(record)) return `/issues/${record}`;
  return `/recommendations/${record}`;
}
