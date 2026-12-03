import { describe, expect, it } from 'vitest';

import { makeIssue, makeRecommendation, makeUser } from '../../../test/fixtures';
import { whyBlocked } from './recommendationRules';
import { whyIssueBlocked } from '../../issues/utils/issueRules';

// The rules that change when MPDSR runs on the backend.
describe('backend rules', () => {
  const holder = makeUser({ id: 'u1', role: 'FACILITY_REPORTER' });
  const someoneElse = makeUser({ id: 'u2', role: 'FACILITY_REPORTER' });
  const chair = makeUser({ id: 'u3', role: 'FACILITY_CHAIR' });

  describe('escalate or de-escalate', () => {
    const inProgress = makeRecommendation({
      status: 'In progress',
      responsiblePersonId: 'u1',
      backend: { recommendationId: 'r1', assignmentId: 'a1', assignmentStatus: 'ACTIVE' },
    });

    it('lets the holder move work that is waiting or in progress', () => {
      expect(whyBlocked('move', inProgress, holder)).toBe('');
      const waiting = { ...inProgress, status: 'Pending acceptance' as const, backend: { ...inProgress.backend!, assignmentStatus: 'PENDING_ACCEPTANCE' as const } };
      expect(whyBlocked('move', waiting, holder)).toBe('');
    });

    it('stops anyone else', () => {
      expect(whyBlocked('move', inProgress, someoneElse)).not.toBe('');
    });

    it('stops it once marked done or escalated to the PCN coordinator', () => {
      const done = { ...inProgress, backend: { ...inProgress.backend!, pendingSubmissionId: 's1' } };
      expect(whyBlocked('move', done, holder)).not.toBe('');
      const escalated = { ...inProgress, backend: { ...inProgress.backend!, assignmentStatus: 'ESCALATED' as const } };
      expect(whyBlocked('move', escalated, holder)).not.toBe('');
    });
  });

  describe('editing a case', () => {
    const logged = makeIssue({ loggedById: 'u1', dateLogged: '2026-11-01' });

    it('lets the reporter edit until the review, however long ago it was logged', () => {
      expect(whyIssueBlocked('edit', logged, holder)).toBe('');
    });

    it('stops the Chair and other reporters', () => {
      expect(whyIssueBlocked('edit', logged, chair)).not.toBe('');
      expect(whyIssueBlocked('edit', logged, someoneElse)).not.toBe('');
    });

    it('locks it once the case is reviewed', () => {
      const reviewed = makeIssue({
        loggedById: 'u1',
        review: { reviewDate: '2026-11-05', finalCause: '', completedAt: '2026-11-05T10:00:00Z', completedById: 'u3' },
      });
      expect(whyIssueBlocked('edit', reviewed, holder)).not.toBe('');
    });
  });

  describe('features the backend does not have yet', () => {
    it('hides Edit on a recommendation', () => {
      const open = makeRecommendation({ status: 'Open', backend: { recommendationId: 'r1' } });
      expect(whyBlocked('edit', open, chair)).toContain('not available');
    });
  });
});
