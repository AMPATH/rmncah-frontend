import type { StoredRecommendation } from '../../issues/services/issueService';
import type { Level, RecommendationStatus } from '../../issues/types/issue.types';
import { isAllowedMove } from '../utils/levels';
import {
  acceptAssignment,
  declineAssignment,
  decideBackendCompletion,
  getBackendRecommendationByCode,
  getBackendRecommendationEvents,
  moveBackendRecommendation,
  reassignBackendRecommendation,
  submitBackendCompletion,
} from './backendRecommendationService';

export type RecommendationEventAction =
  | 'accepted'
  | 'escalated'
  | 'de-escalated'
  | 'marked-done'
  | 'approved'
  | 'rejected'
  | 'marked-overdue'
  | 'reassigned'
  | 'auto-escalated'
  | 'edited'
  | 'cancelled'
  | 'released'
  | 'declined';

export interface RecommendationEvent {
  id: string;
  code: string;
  at: string;
  byUserId: string;
  // The person's name, as MPDSR may not know them.
  byName?: string;
  action: RecommendationEventAction;
  fromStatus: RecommendationStatus;
  toStatus: RecommendationStatus;
  note: string;
}

export function getRecommendationByCode(code: string): Promise<StoredRecommendation | null> {
  return getBackendRecommendationByCode(code);
}

export function getRecommendationEvents(code: string): Promise<RecommendationEvent[]> {
  return getBackendRecommendationEvents(code);
}

// The backend keeps history per recommendation only, so there is none across recommendations.
export function getAllRecommendationEvents(): Promise<RecommendationEvent[]> {
  return Promise.resolve([]);
}

function assignmentOf(recommendation: StoredRecommendation): string {
  const assignmentId = recommendation.backend?.assignmentId;
  if (!assignmentId) throw new Error('This recommendation has no assignment.');
  return assignmentId;
}

// The responsible person turns the assignment down, with a reason. The backend sends it to the
// coordinator to give to someone else.
export async function declineRecommendation(recommendation: StoredRecommendation, reason: string): Promise<void> {
  await declineAssignment(assignmentOf(recommendation), reason);
}

export async function acceptRecommendation(recommendation: StoredRecommendation): Promise<void> {
  await acceptAssignment(assignmentOf(recommendation));
}

export async function escalateRecommendation(
  recommendation: StoredRecommendation,
  direction: 'escalate' | 'de-escalate',
  targetLevel: Level,
  targetUserId: string,
  reason: string,
  issueType?: string
): Promise<void> {
  if (!isAllowedMove(recommendation.level, direction, targetLevel, issueType)) {
    throw new Error(`Cannot ${direction} from ${recommendation.level || 'no level'} to ${targetLevel}`);
  }
  await moveBackendRecommendation(recommendation, targetLevel, targetUserId, reason);
}

// A completion submission, which notifies the Chair itself.
export async function markRecommendationDone(
  recommendation: StoredRecommendation,
  remarks: string,
  evidence: File | null
): Promise<void> {
  await submitBackendCompletion(recommendation, remarks, evidence);
}

// The Chair verifies or returns the submission waiting for them.
export async function decideRecommendation(
  recommendation: StoredRecommendation,
  decision: 'approve' | 'reject',
  reason: string
): Promise<void> {
  await decideBackendCompletion(recommendation, decision, reason);
}

// Overdue work goes to a new person at a level, with a new completion date.
export async function reassignRecommendation(
  recommendation: StoredRecommendation,
  level: Level | '',
  newUserId: string,
  newDueDate: string,
  reason: string
): Promise<void> {
  if (level === '') throw new Error('Choose the level.');
  await reassignBackendRecommendation(recommendation, level, newUserId, newDueDate, reason);
}
