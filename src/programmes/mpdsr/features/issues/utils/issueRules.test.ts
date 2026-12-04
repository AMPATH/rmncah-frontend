import { describe, expect, it } from 'vitest';
import { makeIssue, makeUser } from '../../../test/fixtures';
import { whyIssueBlocked } from './issueRules';

describe('whyIssueBlocked', () => {
  const logger = makeUser({ id: 'u3', role: 'FACILITY_REPORTER' });
  const otherReporter = makeUser({ id: 'u2', role: 'FACILITY_REPORTER' });
  const chair = makeUser({ id: 'u4', role: 'FACILITY_CHAIR' });
  const issue = makeIssue({ loggedById: 'u3' });

  it('lets only the person who logged it edit it', () => {
    expect(whyIssueBlocked('edit', issue, logger)).toBe('');
    expect(whyIssueBlocked('edit', issue, otherReporter)).not.toBe('');
    expect(whyIssueBlocked('edit', issue, chair)).not.toBe('');
  });

  it('locks it once the chair has reviewed the case', () => {
    const reviewed = makeIssue({
      loggedById: 'u3',
      review: { reviewDate: '2026-11-19', finalCause: 'X', completedAt: '2026-11-19T10:00:00Z', completedById: 'u4' },
    });
    expect(whyIssueBlocked('edit', reviewed, logger)).toMatch(/locked/);
  });

  it('never lets anyone cancel an issue, and blocks a cancelled one', () => {
    expect(whyIssueBlocked('cancel', issue, logger)).not.toBe('');
    expect(whyIssueBlocked('edit', { ...issue, cancelled: true }, logger)).not.toBe('');
  });
});
