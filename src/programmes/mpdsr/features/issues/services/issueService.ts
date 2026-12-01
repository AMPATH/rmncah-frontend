import { apiGet, apiPost } from '../../../api/apiClient';
import { placesWithin } from '../../../auth/locations';
import type { Location } from '../../../auth/locations';
import type { IssueReview } from '../utils/caseReview';
import type { AppNotification } from '../../notifications/types/notification.types';
import { markOverdue } from '../../recommendations/services/recommendationService';
import type {
  DraftRecommendation,
  IssueType,
  User,
  Recommendation,
  RecommendationStatus,
  Setting,
} from '../types/issue.types';
import type { BirthOutcome, NearMissInfo } from '../types/nearMiss.types';
import { USES_BACKEND } from '../../../config/dataSource';
import { createBackendCase, getBackendCase, getBackendCases } from './backendCaseService';
import { getBackendRecommendations, type BackendLink } from '../../recommendations/services/backendRecommendationService';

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
  // On the backend: the recommendation wording saved on the case, by delay ("1st" to its text).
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
  // On the backend: the IDs MPDSR needs to act on it.
  backend?: BackendLink;
}

export function getIssues(): Promise<StoredIssue[]> {
  return USES_BACKEND ? getBackendCases() : apiGet<StoredIssue[]>('/issues');
}

// The issue with this code, in full, as a list of one (or none). On the backend the case list
// leaves out the contributing factors, so the case is read on its own.
export async function getIssueByCode(code: string): Promise<StoredIssue[]> {
  const found = (await getIssues()).filter((issue) => issue.code === code);
  if (!USES_BACKEND || found.length === 0) return found;
  return [await getBackendCase(found[0].id)];
}

export function getIssue(id: string): Promise<StoredIssue> {
  return USES_BACKEND ? getBackendCase(id) : apiGet<StoredIssue>(`/issues/${id}`);
}

export async function getStoredRecommendations(): Promise<StoredRecommendation[]> {
  if (USES_BACKEND) return getBackendRecommendations();
  const recommendations = await apiGet<StoredRecommendation[]>('/recommendations');
  return markOverdue(recommendations);
}

export async function createIssueWithRecommendations(
  issue: NewIssue,
  drafts: DraftRecommendation[],
  today: string
): Promise<StoredIssue> {
  if (USES_BACKEND) return createCaseOnBackend(issue, drafts, today);
  const existing = await getIssues();
  const year = today.slice(0, 4);
  const sequence = String(existing.length + 1).padStart(4, '0');
  const issueCode = `ISS-${year}-${sequence}`;

  const savedIssue = await apiPost<StoredIssue>('/issues', {
    ...issue,
    code: issueCode,
    dateLogged: today,
  });

  await notifyChairsToReview(savedIssue, today);

  for (const [index, draft] of drafts.entries()) {
    const code = `${issueCode}-R${index + 1}`;

    await apiPost<StoredRecommendation>('/recommendations', {
      ...draft,
      code,
      issueId: savedIssue.id,
      issueCode,
      dueDate: draft.dateOfCompletion,
      status: 'Pending review',
      timesRedone: 0,
      dateLogged: today,
    });
  }

  return savedIssue;
}

// On the backend the case gets its number there, and each factor's recommendation wording is
// saved with it. The rest of each recommendation (person, level, dates) stays on db.json for now.
async function createCaseOnBackend(issue: NewIssue, drafts: DraftRecommendation[], today: string): Promise<StoredIssue> {
  const savedIssue = await createBackendCase(
    issue,
    drafts.map((draft) => ({ gap: draft.gap, text: draft.text })),
  );
  for (const [index, draft] of drafts.entries()) {
    await apiPost<StoredRecommendation>('/recommendations', {
      ...draft,
      code: `${savedIssue.code}-R${index + 1}`,
      issueId: savedIssue.id,
      issueCode: savedIssue.code,
      dueDate: draft.dateOfCompletion,
      status: 'Pending review',
      timesRedone: 0,
      dateLogged: today,
    });
  }
  return savedIssue;
}

async function notifyChairsToReview(issue: StoredIssue, today: string) {
  try {
    const [users, locations] = await Promise.all([apiGet<User[]>('/users'), apiGet<Location[]>('/locations')]);
    const chairs = users.filter(
      (user) =>
        user.role === 'FACILITY_CHAIR' &&
        user.active !== false &&
        user.deleted !== true &&
        placesWithin(user.assignedLocations, locations).has(issue.loggedAt)
    );
    for (const chair of chairs) {
      await apiPost<AppNotification>('/notifications', {
        recipientId: chair.id,
        date: today,
        at: new Date().toISOString(),
        message: `New issue ${issue.code} needs your case review`,
        recommendationId: issue.code,
        from: 'System',
        category: 'review-needed',
        read: false,
      });
    }
  } catch {
    return;
  }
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
