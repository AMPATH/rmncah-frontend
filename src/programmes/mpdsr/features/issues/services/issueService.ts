import type { IssueReview } from '../utils/caseReview';
import type { DraftRecommendation, IssueType, Recommendation, RecommendationStatus, Setting } from '../types/issue.types';
import type { BirthOutcome, NearMissInfo } from '../types/nearMiss.types';
import { createBackendCase, getBackendCase, getBackendCases } from './backendCaseService';
import {
  getBackendRecommendations,
  getBackendRecommendationsOfCase,
  type BackendLink,
} from '../../recommendations/services/backendRecommendationService';

export interface NewIssue {
  setting: Setting | '';
  loggedAt: string;
  issueType: IssueType | '';
  dateOfBirth: string;
  gender: string;
  causeOfDeath: string;
  periodOfDeath: string;
  gestationWeeks: string;
  daysPostpartum: string;
  dateOfDeath: string;
  dateOfNotification: string;
  dateOfAudit: string;
  contributingFactors: string[];
  comments: string;
  loggedById?: string;
  // Perinatal deaths only.
  birthOutcome?: BirthOutcome | '';
  // Near misses only.
  nearMiss?: NearMissInfo;
}

export interface StoredIssue extends NewIssue {
  id: string;
  code: string;
  dateLogged: string;
  cancelled?: boolean;
  cancelReason?: string;
  review?: IssueReview;
  // The recommendation wording saved on the case, by delay ("1st" to its text).
  recommendationTexts?: Record<string, string>;
}

export interface StoredRecommendation extends DraftRecommendation {
  id: string;
  code: string;
  issueId: string;
  issueCode: string;
  dueDate: string;
  status: RecommendationStatus;
  timesRedone: number;
  dateLogged: string;
  // The IDs MPDSR needs to act on it on the backend.
  backend?: BackendLink;
}

export function getIssues(): Promise<StoredIssue[]> {
  return getBackendCases();
}

// The issue with this code, in full, as a list of one (or none). The case list leaves out the
// contributing factors, so the case is read on its own.
export async function getIssueByCode(code: string): Promise<StoredIssue[]> {
  const found = (await getIssues()).filter((issue) => issue.code === code);
  if (found.length === 0) return found;
  return [await getBackendCase(found[0].id)];
}

export function getIssue(id: string): Promise<StoredIssue> {
  return getBackendCase(id);
}

export function getStoredRecommendations(): Promise<StoredRecommendation[]> {
  return getBackendRecommendations();
}

// Only the recommendations of the issue with this code.
export function getRecommendationsOfIssue(code: string): Promise<StoredRecommendation[]> {
  return getBackendRecommendationsOfCase(code);
}

// The backend gives the case its number and saves each factor's recommendation wording with it.
// The Facility MPDSR Chair completes the rest in the case review.
export function createIssueWithRecommendations(issue: NewIssue, drafts: DraftRecommendation[]): Promise<StoredIssue> {
  return createBackendCase(
    issue,
    drafts.map((draft) => ({ gap: draft.gap, text: draft.text })),
  );
}

export function toTableRow(recommendation: StoredRecommendation): Recommendation {
  return {
    id: recommendation.code,
    issueId: recommendation.issueCode,
    text: recommendation.text,
    level: recommendation.level,
    dueDate: recommendation.dueDate,
    status: recommendation.status,
    timesRedone: recommendation.timesRedone,
  };
}

export async function getRecommendations(): Promise<Recommendation[]> {
  const stored = await getStoredRecommendations();
  return stored.map(toTableRow);
}
