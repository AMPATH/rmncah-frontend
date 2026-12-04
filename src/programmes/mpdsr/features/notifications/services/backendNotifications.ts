import { server } from '../../../api/backendApi';
import type { AppNotification, NotificationCategory } from '../types/notification.types';
import type { CaseRecommendation, CaseResponse } from '../../issues/types/backendCase.types';

// MPDSR notifications from the backend (/notifications): the signed-in person's own, newest first.

export interface BackendNotification {
  id: string;
  event: string;
  title: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  isRead: boolean;
  createdAt: string;
}

const CATEGORY: Record<string, NotificationCategory> = {
  CASE_SUBMITTED: 'review-needed',
  CASE_READY_FOR_CLOSURE: 'approval-needed',
  CASE_CLOSED: 'reviewed',
  ASSIGNMENT_CREATED: 'assigned',
  ASSIGNMENT_ACCEPTED: 'assigned',
  ASSIGNMENT_DECLINED: 'rejected',
  ACCEPTANCE_REMINDER: 'reminder',
  ACCEPTANCE_OVERDUE: 'overdue',
  IMPLEMENTATION_OVERDUE: 'overdue',
  UNACCEPTED_ESCALATED: 'escalated',
  DECLINED_ASSIGNMENT_ESCALATED: 'escalated',
  ESCALATION_REASSIGNED: 'escalated',
  COMPLETION_SUBMITTED: 'approval-needed',
  COMPLETION_RETURNED: 'rejected',
  COMPLETION_VERIFIED: 'approved',
  ASSIGNMENT_MOVED: 'escalated',
  DUE_DATE_REMINDER: 'reminder',
};

// Notifications about the case itself; the rest are about one of its recommendations.
const CASE_EVENTS = new Set(['CASE_SUBMITTED', 'CASE_READY_FOR_CLOSURE', 'CASE_CLOSED']);

// The case number and recommendation are written in the message ("Case number: MPDSR-…",
// "Recommendation: …"); MPDSR links cases by number and recommendations by code ("…-R2").
function caseNumberIn(message: string): string {
  return /Case number:\s*(\S+)/.exec(message)?.[1] ?? '';
}

function recommendationTextIn(message: string): string {
  return /Recommendation:\s*(.+)/.exec(message)?.[1]?.trim() ?? '';
}

// The wording of each case's recommendations, in the order that gives their codes.
export type RecommendationTexts = Map<string, string[]>;

// The record a notification opens: the recommendation's code when it can be found on its case,
// otherwise the case number.
export function recordOf(item: BackendNotification, texts: RecommendationTexts = new Map()): string {
  const caseNumber = caseNumberIn(item.message);
  if (!caseNumber || CASE_EVENTS.has(item.event)) return caseNumber;
  const index = (texts.get(caseNumber) ?? []).indexOf(recommendationTextIn(item.message));
  return index === -1 ? caseNumber : `${caseNumber}-R${index + 1}`;
}

async function recommendationTexts(items: BackendNotification[]): Promise<RecommendationTexts> {
  const texts: RecommendationTexts = new Map();
  const numbers = new Set(
    items.filter((item) => !CASE_EVENTS.has(item.event)).map((item) => caseNumberIn(item.message)).filter(Boolean),
  );
  await Promise.all(
    [...numbers].map(async (caseNumber) => {
      try {
        const found = await server.getAll<CaseResponse>('/cases', { search: caseNumber });
        const item = found.find((entry) => entry.caseNumber === caseNumber);
        if (!item) return;
        const rows = await server.get<CaseRecommendation[]>(`/recommendations/cases/${item.id}`);
        texts.set(caseNumber, rows.map((row) => row.recommendation.trim()));
      } catch {
        // Without it the notification opens the case instead.
      }
    }),
  );
  return texts;
}

export function toAppNotification(
  item: BackendNotification,
  recipientId: string,
  texts: RecommendationTexts = new Map(),
): AppNotification {
  return {
    id: item.id,
    recipientId,
    date: item.createdAt.slice(0, 10),
    at: item.createdAt,
    message: item.title,
    recommendationId: recordOf(item, texts),
    from: 'System',
    category: CATEGORY[item.event] ?? 'reminder',
    read: item.isRead,
  };
}

export async function getBackendNotifications(recipientId: string): Promise<AppNotification[]> {
  const items = await server.getAll<BackendNotification>('/notifications');
  const texts = await recommendationTexts(items);
  return items.map((item) => toAppNotification(item, recipientId, texts));
}

// How many of the signed-in person's notifications are unread, counted by the backend.
export async function getBackendUnreadCount(): Promise<number> {
  const { unreadCount } = await server.get<{ unreadCount: number }>('/notifications/unread-count');
  return unreadCount;
}

export async function markBackendNotificationRead(id: string): Promise<void> {
  await server.patch(`/notifications/${id}/read`, {});
}

export async function markAllBackendNotificationsRead(): Promise<void> {
  await server.patch('/notifications/read-all', {});
}
