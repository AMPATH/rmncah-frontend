import type { User } from '../features/issues/types/issue.types';
import type { StoredIssue, StoredRecommendation } from '../features/issues/services/issueService';
import type { RecommendationEvent } from '../features/recommendations/services/recommendationService';

// Test stand-ins for the backend permissions each built-in role is usually given.
const holder = ['mpdsr.recommendations.accept', 'mpdsr.recommendations.mark_done', 'mpdsr.recommendations.read'];
export const permissionsOf: Record<User['role'], string[]> = {
  CHP: ['mpdsr.cases.create', 'mpdsr.recommendations.create', ...holder, 'mpdsr.reports.read'],
  FACILITY_REPORTER: ['mpdsr.cases.create', 'mpdsr.recommendations.create', ...holder, 'mpdsr.reports.read'],
  FACILITY_CHAIR: [
    'mpdsr.case_reviews.create',
    'mpdsr.recommendations.create',
    ...holder,
    'mpdsr.recommendations.approve',
    'mpdsr.reports.read',
  ],
  FACILITY_IN_CHARGE: [...holder, 'mpdsr.reports.read'],
  PCN_COORDINATOR: [...holder, 'mpdsr.recommendations.reassign', 'mpdsr.reports.read'],
  SUBCOUNTY_COORDINATOR: [...holder, 'mpdsr.reports.read'],
  COUNTY_SURVEILLANCE_LEAD: [...holder, 'mpdsr.reports.read'],
};

export function makeUser(fields: Partial<User> = {}): User {
  const role = fields.role ?? 'FACILITY_REPORTER';
  return {
    id: 'u1',
    fullName: 'Test User',
    cadre: 'Nurse',
    email: 'test.user@example.org',
    level: 'facility',
    assignedLocations: ['Huruma Sub-County Hospital'],
    role,
    permissions: permissionsOf[role],
    ...fields,
  };
}

export function makeIssue(fields: Partial<StoredIssue> = {}): StoredIssue {
  return {
    id: 'i1',
    code: 'ISS-2026-0001',
    dateLogged: '2026-11-01',
    setting: 'facility',
    loggedAt: 'Huruma Sub-County Hospital',
    issueType: 'maternal',
    dateOfBirth: '',
    gender: '',
    causeOfDeath: '',
    periodOfDeath: '',
    gestationWeeks: '',
    daysPostpartum: '',
    dateOfDeath: '',
    dateOfNotification: '',
    dateOfAudit: '',
    contributingFactors: [],
    comments: '',
    ...fields,
  };
}

export function makeRecommendation(fields: Partial<StoredRecommendation> = {}): StoredRecommendation {
  return {
    id: 'r1',
    code: 'ISS-2026-0001-R1',
    issueId: 'i1',
    issueCode: 'ISS-2026-0001',
    gap: '',
    text: 'Roster a second midwife',
    responsiblePersonId: 'u1',
    classification: 'immediate',
    level: 'facility',
    dateOfCompletion: '2026-12-01',
    dueDate: '2026-12-01',
    status: 'Open',
    timesRedone: 0,
    dateLogged: '2026-11-01',
    backend: { recommendationId: 'br1', assignmentId: 'a1', assignmentStatus: 'ACTIVE' },
    ...fields,
  };
}

export function makeEvent(fields: Partial<RecommendationEvent> = {}): RecommendationEvent {
  return {
    id: 'e1',
    code: 'ISS-2026-0001-R1',
    at: '2026-11-02T09:00:00.000Z',
    byUserId: 'u1',
    action: 'accepted',
    fromStatus: 'Pending acceptance',
    toStatus: 'In progress',
    note: '',
    ...fields,
  };
}
