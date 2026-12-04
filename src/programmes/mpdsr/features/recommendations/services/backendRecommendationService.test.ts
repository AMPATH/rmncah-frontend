import { describe, expect, it } from 'vitest';
import {
  caseNumberOfCode,
  eventsOf,
  statusOf,
  toStoredRecommendation,
  type BackendAssignment,
  type BackendSubmission,
} from './backendRecommendationService';
import type { CaseLookups } from '../../issues/utils/caseMapping';
import type { CaseRecommendation, CaseResponse } from '../../issues/types/backendCase.types';

const lookups: CaseLookups = {
  causes: [],
  factors: [{ id: 'f-poverty', delayLevel: 'FIRST', name: 'Poverty' }],
  places: [],
};

const item = { id: 'case-1', caseNumber: 'MPDSR-F010-2026-000010', createdAt: '2026-12-01T08:00:00.000Z' } as CaseResponse;

const row: CaseRecommendation = {
  id: 'rec-1',
  caseContributingFactorId: 'cf-1',
  recommendation: 'Community savings for transport',
  isActive: true,
  createdAt: '2026-12-01T08:00:00.000Z',
  caseContributingFactor: { id: 'cf-1', contributingFactorId: 'f-poverty', isActive: true },
};

const assignment = (overrides: Partial<BackendAssignment> = {}): BackendAssignment => ({
  id: 'a1',
  recommendationId: 'rec-1',
  classification: 'IMMEDIATE',
  targetLevel: 'FACILITY',
  responsibleUserId: 'u-mercy',
  assignedBy: 'u-john',
  dueDate: '2026-12-31',
  instructions: null,
  acceptedBy: null,
  acceptedAt: null,
  declinedBy: null,
  declinedAt: null,
  declineReason: null,
  reassignmentReason: null,
  status: 'PENDING_ACCEPTANCE',
  previousAssignmentId: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  responsibleUser: { firstName: 'Mercy', lastName: 'Bor' },
  assigner: { firstName: 'John', lastName: 'Kimutai' },
  ...overrides,
});

const submission = (status: BackendSubmission['status']): BackendSubmission => ({
  id: `s-${status}`,
  assignmentId: 'a1',
  completionSummary: 'Savings group set up with 20 members',
  status,
  submittedBy: 'u-mercy',
  submittedAt: '2026-12-05T10:00:00.000Z',
  reviewedBy: status === 'PENDING' ? null : 'u-john',
  reviewedAt: status === 'PENDING' ? null : '2026-12-06T10:00:00.000Z',
  reviewRemarks: status === 'RETURNED' ? 'Attach the member list' : null,
  evidence: [],
});

describe('backend recommendations', () => {
  it('works out the MPDSR status from the assignment and submissions', () => {
    const today = '2026-12-10';
    expect(statusOf(true, undefined, [], today)).toBe('Pending review');
    expect(statusOf(false, assignment(), [], today)).toBe('Cancelled');
    expect(statusOf(true, assignment(), [], today)).toBe('Pending acceptance');
    expect(statusOf(true, assignment({ status: 'ACTIVE' }), [], today)).toBe('In progress');
    expect(statusOf(true, assignment({ status: 'ACTIVE' }), [submission('PENDING')], today)).toBe('Pending approval');
    expect(statusOf(true, assignment({ status: 'ACTIVE', dueDate: '2026-12-09' }), [], today)).toBe('Overdue');
    expect(statusOf(true, assignment({ status: 'COMPLETED' }), [], today)).toBe('Closed');
    expect(statusOf(true, assignment({ status: 'DECLINED' }), [], today)).toBe('Overdue');
    expect(statusOf(true, assignment({ status: 'ESCALATED' }), [], today)).toBe('Overdue');
  });

  it('builds the MPDSR record, coded by case number and place', () => {
    const stored = toStoredRecommendation(
      item,
      row,
      1,
      { assignments: [assignment({ status: 'ACTIVE', redoCount: 2 })] },
      [submission('RETURNED'), submission('PENDING')],
      lookups,
      '2026-12-10',
    );
    expect(stored).toMatchObject({
      id: 'rec-1',
      code: 'MPDSR-F010-2026-000010-R2',
      issueId: 'case-1',
      issueCode: 'MPDSR-F010-2026-000010',
      gap: '1st delay: Poverty',
      responsiblePersonId: 'u-mercy',
      classification: 'immediate',
      level: 'facility',
      dueDate: '2026-12-31',
      status: 'Pending approval',
      timesRedone: 2,
      dateLogged: '2026-12-01',
      backend: { recommendationId: 'rec-1', assignmentId: 'a1', pendingSubmissionId: 's-PENDING', holderName: 'Mercy Bor' },
    });
    expect(caseNumberOfCode(stored.code)).toBe('MPDSR-F010-2026-000010');
    // Its history comes with it, coded the same way, so the overview can count sent-back work.
    expect(stored.backend.events?.map((event) => [event.code, event.action])).toContainEqual([
      'MPDSR-F010-2026-000010-R2',
      'rejected',
    ]);
  });

  it('marks work that went to the PCN coordinator as escalated', () => {
    const stored = toStoredRecommendation(
      item,
      row,
      0,
      { assignments: [assignment({ status: 'ESCALATED' })] },
      [],
      lookups,
      '2026-12-10',
    );
    expect(stored.status).toBe('Overdue');
    expect(stored.backend.escalated).toBe(true);
  });

  it('tells a holder moving the work up or down apart from a reassignment', () => {
    const first = assignment({ id: 'a1', status: 'SUPERSEDED', targetLevel: 'FACILITY', responsibleUserId: 'u-mercy' });
    const up = assignment({
      id: 'a2',
      previousAssignmentId: 'a1',
      targetLevel: 'SUB_COUNTY',
      assignedBy: 'u-mercy',
      responsibleUserId: 'u-sc',
      createdAt: '2026-12-03T10:00:00.000Z',
    });
    const back = assignment({
      id: 'a3',
      previousAssignmentId: 'a2',
      targetLevel: 'FACILITY',
      assignedBy: 'u-sc',
      responsibleUserId: 'u-mercy',
      createdAt: '2026-12-04T10:00:00.000Z',
    });
    const chair = assignment({
      id: 'a4',
      previousAssignmentId: 'a3',
      assignedBy: 'u-john',
      responsibleUserId: 'u-other',
      createdAt: '2026-12-05T10:00:00.000Z',
    });
    const actions = eventsOf('X-R1', { assignments: [first, up, back, chair] }, []).map((event) => event.action);
    expect(actions).toEqual(['released', 'escalated', 'de-escalated', 'reassigned']);
  });

  it('tells the history: assigned, accepted, marked done and returned', () => {
    const events = eventsOf(
      'X-R1',
      { assignments: [assignment({ status: 'ACTIVE', acceptedAt: '2026-12-02T08:00:00.000Z', acceptedBy: 'u-mercy' })] },
      [submission('RETURNED')],
    );
    expect(events.map((event) => [event.action, event.byName ?? ''])).toEqual([
      ['released', 'John Kimutai'],
      ['accepted', ''],
      ['marked-done', ''],
      ['rejected', ''],
    ]);
    expect(events[3].note).toBe('Attach the member list');
  });
});
