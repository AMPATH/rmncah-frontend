import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/apiClient', () => ({ apiGet: vi.fn(), apiPatch: vi.fn(), apiPost: vi.fn() }));

import { issueDifferences, type IssueChanges } from './issueEditService';
import { makeIssue } from '../../../test/fixtures';
import { emptyNearMiss, type NearMissInfo } from '../types/nearMiss.types';
import type { StoredIssue } from './issueService';

const changesFrom = (issue: StoredIssue, extra: Partial<IssueChanges> = {}): IssueChanges => ({
  dateOfBirth: issue.dateOfBirth,
  gender: issue.gender,
  causeOfDeath: issue.causeOfDeath,
  periodOfDeath: issue.periodOfDeath,
  gestationWeeks: issue.gestationWeeks,
  daysPostpartum: issue.daysPostpartum,
  dateOfDeath: issue.dateOfDeath,
  dateOfNotification: issue.dateOfNotification,
  dateOfAudit: issue.dateOfAudit,
  contributingFactors: issue.contributingFactors,
  comments: issue.comments,
  ...extra,
});

const nearMiss: NearMissInfo = {
  dateOfComplication: '2026-11-20',
  dateOfAdmission: '2026-11-20',
  dateOfDischarge: '',
  periodOfComplication: 'intrapartum',
  parity: '2',
  gestationWeeks: '38',
  clinicalSummary: 'Postpartum haemorrhage, managed with oxytocin.',
};

describe('issueDifferences', () => {
  it('finds nothing when nothing changed', () => {
    const issue = makeIssue({ issueType: 'perinatal', birthOutcome: 'stillbirth' });
    expect(issueDifferences(issue, changesFrom(issue, { birthOutcome: 'stillbirth' }))).toEqual([]);
  });

  it('names a changed birth outcome in words', () => {
    const issue = makeIssue({ issueType: 'perinatal', birthOutcome: 'stillbirth' });
    expect(issueDifferences(issue, changesFrom(issue, { birthOutcome: 'live-birth' }))).toEqual([
      { field: 'Birth outcome', from: 'Stillbirth', to: 'Live birth' },
    ]);
  });

  it('notes a birth outcome added to an older case', () => {
    const issue = makeIssue({ issueType: 'perinatal' });
    expect(issueDifferences(issue, changesFrom(issue, { birthOutcome: 'unknown' }))).toEqual([
      { field: 'Birth outcome', from: '—', to: 'Unknown' },
    ]);
  });

  it('lists each near-miss detail that changed', () => {
    const issue = makeIssue({ issueType: 'near-miss', nearMiss });
    const changes = changesFrom(issue, { nearMiss: { ...nearMiss, parity: '3', dateOfDischarge: '2026-11-24' } });
    expect(issueDifferences(issue, changes)).toEqual([
      { field: 'Date of discharge', from: '—', to: '2026-11-24' },
      { field: 'Parity', from: '2', to: '3' },
    ]);
  });

  it('treats an older near miss with no details as empty', () => {
    const issue = makeIssue({ issueType: 'near-miss' });
    expect(issueDifferences(issue, changesFrom(issue, { nearMiss: emptyNearMiss }))).toEqual([]);
    expect(issueDifferences(issue, changesFrom(issue, { nearMiss: { ...emptyNearMiss, parity: '1' } }))).toEqual([
      { field: 'Parity', from: '—', to: '1' },
    ]);
  });
});
