import { apiGet, apiPatch, apiPost } from '../../../api/apiClient';
import type { NewIssue, StoredIssue, StoredRecommendation } from './issueService';
import { cancelRecommendation } from '../../recommendations/services/recommendationService';
import { birthOutcomeLabels, emptyNearMiss, type BirthOutcome, type NearMissInfo } from '../types/nearMiss.types';
import { USES_BACKEND } from '../../../config/dataSource';
import { archiveBackendCase, updateBackendCase } from './backendCaseService';

export const editableIssueFields = {
  dateOfBirth: 'Date of birth',
  gender: 'Gender',
  causeOfDeath: 'Cause of death',
  periodOfDeath: 'Period of death',
  gestationWeeks: 'Gestation (weeks)',
  daysPostpartum: 'Days postpartum',
  dateOfDeath: 'Date of death',
  dateOfNotification: 'Date of notification',
  dateOfAudit: 'Date of audit',
  contributingFactors: 'Contributing factors',
  comments: 'Comments',
  birthOutcome: 'Birth outcome',
} as const;

// Near-miss details, named as they appear in the issue's history.
export const nearMissFieldLabels: Record<keyof NearMissInfo, string> = {
  dateOfComplication: 'Date of complication',
  periodOfComplication: 'Period of complication',
  dateOfAdmission: 'Date of admission',
  dateOfDischarge: 'Date of discharge',
  parity: 'Parity',
  gestationWeeks: 'Gestation at complication (weeks)',
  clinicalSummary: 'Clinical summary',
};

export type EditableIssueField = keyof typeof editableIssueFields;
// birthOutcome is sent for perinatal deaths only, nearMiss for near misses only.
export type IssueChanges = Pick<NewIssue, EditableIssueField> & { nearMiss?: NearMissInfo };

export interface IssueFieldChange {
  field: string;
  from: string;
  to: string;
}

export interface IssueEvent {
  id: string;
  issueCode: string;
  at: string;
  byUserId: string;
  action: 'edited' | 'cancelled' | 'reviewed';
  note: string;
  changes: IssueFieldChange[];
}

function asText(field: EditableIssueField, value: string | string[]): string {
  if (Array.isArray(value)) return value.join('; ');
  if (field === 'birthOutcome' && value !== '') return birthOutcomeLabels[value as BirthOutcome] ?? value;
  return value;
}

function nearMissDifferences(before: NearMissInfo | undefined, after: NearMissInfo): IssueFieldChange[] {
  const from = { ...emptyNearMiss, ...before };
  return (Object.keys(nearMissFieldLabels) as (keyof NearMissInfo)[])
    .filter((field) => from[field] !== after[field])
    .map((field) => ({ field: nearMissFieldLabels[field], from: from[field] || '—', to: after[field] || '—' }));
}

export function issueDifferences(issue: StoredIssue, changes: IssueChanges): IssueFieldChange[] {
  const fields = (Object.keys(editableIssueFields) as EditableIssueField[])
    .filter((field) => asText(field, issue[field] ?? '') !== asText(field, changes[field] ?? ''))
    .map((field) => ({
      field: editableIssueFields[field],
      from: asText(field, issue[field] ?? '') || '—',
      to: asText(field, changes[field] ?? '') || '—',
    }));
  return changes.nearMiss ? [...fields, ...nearMissDifferences(issue.nearMiss, changes.nearMiss)] : fields;
}

export function getIssueEvents(issueCode: string): Promise<IssueEvent[]> {
  return apiGet<IssueEvent[]>('/issueEvents', { issueCode });
}

export async function recordIssueEvent(event: Omit<IssueEvent, 'id' | 'at'>): Promise<void> {
  await apiPost<IssueEvent>('/issueEvents', { ...event, at: new Date().toISOString() });
}

export async function editIssue(
  issue: StoredIssue,
  byUserId: string,
  changes: IssueChanges,
  reason: string
): Promise<StoredIssue> {
  const differences = issueDifferences(issue, changes);
  const updated = USES_BACKEND
    ? await updateBackendCase(issue, changes)
    : await apiPatch<StoredIssue>(`/issues/${issue.id}`, changes);
  await recordIssueEvent({ issueCode: issue.code, byUserId, action: 'edited', note: reason, changes: differences });
  return updated;
}

export async function cancelIssue(
  issue: StoredIssue,
  byUserId: string,
  reason: string,
  recommendations: StoredRecommendation[]
): Promise<StoredIssue> {
  // The backend archives the case; the reason is kept in the issue's history.
  const updated = USES_BACKEND
    ? await archiveBackendCase(issue)
    : await apiPatch<StoredIssue>(`/issues/${issue.id}`, { cancelled: true, cancelReason: reason });
  await recordIssueEvent({ issueCode: issue.code, byUserId, action: 'cancelled', note: reason, changes: [] });

  const running = recommendations.filter(
    (recommendation) => recommendation.status !== 'Closed' && recommendation.status !== 'Cancelled'
  );
  for (const recommendation of running) {
    await cancelRecommendation(recommendation, byUserId, `Issue ${issue.code} cancelled: ${reason}`);
  }
  return updated;
}
