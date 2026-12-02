import { describe, expect, it } from 'vitest';
import { recordOf, toAppNotification } from './backendNotifications';

describe('backend notifications', () => {
  it('shows a new case for the Chair as a review, linked by its case number', () => {
    const item = {
      id: 'n1',
      event: 'CASE_SUBMITTED',
      title: 'New MPDSR case submitted for review',
      message: 'A new MPDSR case has been submitted.\n\nCase number: MPDSR-TEST-UG-F010-2026-000009\nCase type: MATERNAL',
      resourceType: 'CASE',
      resourceId: 'case-1',
      isRead: false,
      createdAt: '2026-12-01T09:40:00.000Z',
    };
    expect(toAppNotification(item, 'u2')).toEqual({
      id: 'n1',
      recipientId: 'u2',
      date: '2026-12-01',
      at: '2026-12-01T09:40:00.000Z',
      message: 'New MPDSR case submitted for review',
      recommendationId: 'MPDSR-TEST-UG-F010-2026-000009',
      from: 'System',
      category: 'review-needed',
      read: false,
    });
  });

  it('opens the recommendation it is about, by its code on the case', () => {
    const item = {
      id: 'n2',
      event: 'ASSIGNMENT_CREATED',
      title: 'New MPDSR recommendation assigned to you',
      message: 'Dear Mercy,\n\nCase number: MPDSR-TEST-UG-F010-2026-000010\nRecommendation: Train staff on PPH\nImplementation deadline: 2026-12-31',
      resourceType: 'ASSIGNMENT',
      resourceId: 'a1',
      isRead: false,
      createdAt: '2026-12-01T09:40:00.000Z',
    };
    const texts = new Map([['MPDSR-TEST-UG-F010-2026-000010', ['Buy a blood fridge', 'Train staff on PPH']]]);
    expect(recordOf(item, texts)).toBe('MPDSR-TEST-UG-F010-2026-000010-R2');
    // Not found on the case: it opens the case instead.
    expect(recordOf(item)).toBe('MPDSR-TEST-UG-F010-2026-000010');
  });
});
