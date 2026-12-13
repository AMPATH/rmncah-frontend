import { describe, expect, it } from 'vitest';
import { notificationLink } from './notificationLink';
import type { AppNotification } from '../types/notification.types';

const base: AppNotification = {
  id: 'n1',
  recipientId: 'u1',
  date: '2026-12-08',
  message: 'Something happened',
  recommendationId: 'MPDSR-TEST-UG-F010-2026-000010',
  from: 'System',
  category: 'escalated',
  read: false,
};

describe('where a notification opens', () => {
  it('opens Overdue and reassign for a PCN Coordinator', () => {
    expect(notificationLink(base, true)).toBe('/actions/overdue');
    expect(notificationLink({ ...base, recommendationId: `${base.recommendationId}-R1` }, true)).toBe('/actions/overdue');
  });

  it('opens the case, its review, or the recommendation for everyone else', () => {
    expect(notificationLink(base)).toBe(`/issues/${base.recommendationId}`);
    expect(notificationLink({ ...base, category: 'review-needed' })).toBe(`/issues/${base.recommendationId}/review`);
    expect(notificationLink({ ...base, recommendationId: `${base.recommendationId}-R2` })).toBe(`/recommendations/${base.recommendationId}-R2`);
    expect(notificationLink({ ...base, category: 'reviewed', recommendationId: `${base.recommendationId}-R2` })).toBe(`/issues/${base.recommendationId}-R2`);
  });
});
