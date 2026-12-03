import type { DraftRecommendation, User } from '../types/issue.types';
import type { StoredIssue, StoredRecommendation } from './issueService';
import { caseLookups, getBackendCase } from './backendCaseService';
import { completeBackendReview } from './backendReviewService';
import { assignRecommendations } from './backendAssignmentService';
import { delayOfGap } from '../utils/delayRecommendations';
import type { IssueFieldChange } from './issueEditService';
import type { IssueReview } from '../utils/caseReview';

// What the chair can change on a recommendation in the review.
export interface ReviewChanges {
  text: string;
  gap: string;
  classification: StoredRecommendation['classification'];
  dueDate: string;
  responsiblePersonId: string;
  level: StoredRecommendation['level'];
}

// Recommendations are never removed or cancelled in the review: the chair completes each one.
export interface ReviewedRecommendation extends ReviewChanges {
  code: string;
}

export interface CaseReviewInput {
  issue: StoredIssue;
  byUserId: string;
  review: Omit<IssueReview, 'completedAt' | 'completedById'>;
  contributingFactors: string[];
  existing: StoredRecommendation[];
  edited: ReviewedRecommendation[];
  added: DraftRecommendation[];
  users: User[];
}

function joined(values: string[]) {
  return values.length > 0 ? values.join('; ') : '—';
}

export function recommendationChanges(original: StoredRecommendation, edited: ReviewedRecommendation, users: User[]) {
  const nameOf = (id: string) => users.find((user) => user.id === id)?.fullName ?? '—';
  const changes: IssueFieldChange[] = [];
  if (edited.text !== original.text) changes.push({ field: `${original.code} text`, from: original.text, to: edited.text });
  if (edited.gap !== original.gap) changes.push({ field: `${original.code} gap`, from: original.gap || '—', to: edited.gap });
  if (edited.classification !== original.classification) {
    changes.push({ field: `${original.code} classification`, from: original.classification || '—', to: edited.classification || '—' });
  }
  if (edited.level !== original.level) {
    changes.push({ field: `${original.code} level`, from: original.level || '—', to: edited.level || '—' });
  }
  if (edited.dueDate !== original.dueDate) {
    changes.push({ field: `${original.code} date of completion`, from: original.dueDate || '—', to: edited.dueDate || '—' });
  }
  if (edited.responsiblePersonId !== original.responsiblePersonId) {
    changes.push({
      field: `${original.code} responsible person`,
      from: original.responsiblePersonId ? nameOf(original.responsiblePersonId) : '—',
      to: nameOf(edited.responsiblePersonId),
    });
  }
  return changes;
}

export function reviewDifferences(input: Omit<CaseReviewInput, 'byUserId'>): IssueFieldChange[] {
  const { issue, review, contributingFactors, existing, edited, added, users } = input;
  const changes: IssueFieldChange[] = [];

  if (review.finalCause !== issue.causeOfDeath) {
    changes.push({ field: 'Cause of death', from: issue.causeOfDeath || '—', to: review.finalCause || '—' });
  }
  if (joined(contributingFactors) !== joined(issue.contributingFactors)) {
    changes.push({ field: 'Contributing factors', from: joined(issue.contributingFactors), to: joined(contributingFactors) });
  }
  for (const item of edited) {
    const original = existing.find((recommendation) => recommendation.code === item.code);
    if (original) changes.push(...recommendationChanges(original, item, users));
  }
  for (const draft of added) {
    changes.push({ field: 'New recommendation', from: '—', to: draft.text });
  }
  return changes;
}

// The review is saved step by step on the backend, then each recommendation is given to the
// person the Chair chose for its delay.
export async function completeCaseReview(input: CaseReviewInput): Promise<StoredIssue> {
  const { issue, review, contributingFactors, existing, edited, added } = input;
  const kept = edited.map((item) => {
    const original = existing.find((recommendation) => recommendation.code === item.code);
    return { ...item, gap: item.gap || original?.gap || '' };
  });
  const chosen = [...kept, ...added.map((draft) => ({ ...draft, dueDate: draft.dateOfCompletion }))];
  const lookups = await caseLookups();
  await completeBackendReview(
    {
      caseId: issue.id,
      issueType: issue.issueType,
      finalCause: review.finalCause,
      contributingFactors,
      recommendations: chosen.map((item) => ({ gap: item.gap, text: item.text })),
    },
    lookups,
  );
  await assignRecommendations(
    issue.id,
    chosen.map((item) => ({
      delay: delayOfGap(item.gap),
      classification: item.classification,
      level: item.level,
      responsiblePersonId: item.responsiblePersonId,
      dueDate: item.dueDate,
    })),
    lookups.factors,
  );
  return getBackendCase(issue.id);
}
