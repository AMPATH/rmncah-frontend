import { server } from '../../../api/backendApi';
import { caseLookups } from '../../issues/services/backendCaseService';
import { factorLabel, type CaseLookups } from '../../issues/utils/caseMapping';
import type { CaseRecommendation, CaseResponse } from '../../issues/types/backendCase.types';
import type { StoredRecommendation } from '../../issues/services/issueService';
import type { Classification, Level, RecommendationStatus } from '../../issues/types/issue.types';
import { getToday } from '../../../utils/dates';
import type { RecommendationEvent } from './recommendationService';
import type { EvidenceFile } from './evidenceService';
import { getBackendPlaceTree } from '../../../auth/backendLocations';
import { TARGET_LEVEL, targetPlace, type EligiblePerson } from '../../issues/services/backendAssignmentService';
import { levelOrder } from '../utils/levels';

// MPDSR recommendations from the backend. The backend keeps each recommendation, who it is assigned
// to (assignments, newest last), and the "done" submissions the Chair verifies. MPDSR's screens
// work with one record per recommendation, so these are put together into that record.

interface Person {
  firstName: string;
  lastName: string;
}

// ESCALATED: not accepted, declined or overdue, and now with the PCN coordinator.
export type AssignmentStatus =
  | 'PENDING_ACCEPTANCE'
  | 'ACTIVE'
  | 'DECLINED'
  | 'SUPERSEDED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'ESCALATED';

export interface BackendAssignment {
  id: string;
  recommendationId: string;
  classification: 'IMMEDIATE' | 'INTERMEDIATE' | 'LONG_TERM';
  targetLevel: 'COUNTY' | 'SUB_COUNTY' | 'FACILITY' | 'COMMUNITY';
  responsibleUserId: string;
  assignedBy: string;
  dueDate: string;
  instructions: string | null;
  acceptedBy: string | null;
  acceptedAt: string | null;
  declinedBy: string | null;
  declinedAt: string | null;
  declineReason: string | null;
  reassignmentReason: string | null;
  status: AssignmentStatus;
  previousAssignmentId: string | null;
  // Times it was redone with a new date after going overdue.
  redoCount?: number;
  createdAt: string;
  responsibleUser?: Person | null;
  assigner?: Person | null;
  acceptedByUser?: Person | null;
  declinedByUser?: Person | null;
}

export interface AssignmentHistory {
  assignments: BackendAssignment[];
}

export interface BackendEvidence {
  id: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface BackendSubmission {
  id: string;
  assignmentId: string;
  completionSummary: string;
  status: 'PENDING' | 'VERIFIED' | 'RETURNED';
  submittedBy: string;
  submittedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewRemarks: string | null;
  evidence: BackendEvidence[];
}

// What MPDSR keeps about a backend recommendation, besides the usual record.
export interface BackendLink {
  recommendationId: string;
  assignmentId?: string;
  assignmentStatus?: AssignmentStatus;
  pendingSubmissionId?: string;
  holderName?: string;
  // With the PCN coordinator, to reassign or action.
  escalated?: boolean;
  // What has happened to it so far, from the data already loaded; pages that count actions use it.
  events?: RecommendationEvent[];
}

const CLASSIFICATION: Record<BackendAssignment['classification'], Classification> = {
  IMMEDIATE: 'immediate',
  INTERMEDIATE: 'intermediate',
  LONG_TERM: 'long-term',
};

const LEVEL: Record<BackendAssignment['targetLevel'], Level> = {
  COUNTY: 'county',
  SUB_COUNTY: 'sub-county',
  FACILITY: 'facility',
  COMMUNITY: 'community',
};

export const nameOfPerson = (person?: Person | null) => (person ? `${person.firstName} ${person.lastName}` : '');

// The assignment in force: the newest one.
export function currentAssignment(history: AssignmentHistory | null): BackendAssignment | undefined {
  const all = history?.assignments ?? [];
  return all[all.length - 1];
}

export function statusOf(
  active: boolean,
  assignment: BackendAssignment | undefined,
  submissions: BackendSubmission[],
  today: string,
): RecommendationStatus {
  if (!active) return 'Cancelled';
  if (!assignment) return 'Pending review';
  switch (assignment.status) {
    case 'PENDING_ACCEPTANCE':
      return 'Pending acceptance';
    case 'ACTIVE':
      if (submissions.some((item) => item.status === 'PENDING')) return 'Pending approval';
      return assignment.dueDate < today ? 'Overdue' : 'In progress';
    case 'COMPLETED':
      return 'Closed';
    case 'DECLINED':
    case 'ESCALATED':
      // Declined, not accepted in time or overdue: waits for the PCN coordinator.
      return 'Overdue';
    default:
      return 'Cancelled';
  }
}

// MPDSR shows recommendations by a code: the case number and its place on the case ("…-R2").
export function recommendationCode(caseNumber: string, index: number): string {
  return `${caseNumber}-R${index + 1}`;
}

export function caseNumberOfCode(code: string): string {
  return code.replace(/-R\d+$/, '');
}

export function toStoredRecommendation(
  item: CaseResponse,
  row: CaseRecommendation,
  index: number,
  history: AssignmentHistory | null,
  submissions: BackendSubmission[],
  lookups: CaseLookups,
  today = getToday(),
): StoredRecommendation & { backend: BackendLink } {
  const assignment = currentAssignment(history);
  const factorId = row.caseContributingFactor?.contributingFactorId;
  const pending = submissions.find((entry) => entry.status === 'PENDING');
  const code = recommendationCode(item.caseNumber, index);
  return {
    id: row.id,
    code,
    issueId: item.id,
    issueCode: item.caseNumber,
    text: row.recommendation,
    gap: factorId ? (factorLabel(factorId, lookups.factors) ?? '') : '',
    responsiblePersonId: assignment?.responsibleUserId ?? '',
    classification: assignment ? CLASSIFICATION[assignment.classification] : '',
    level: assignment ? LEVEL[assignment.targetLevel] : '',
    dateOfCompletion: assignment?.dueDate ?? '',
    dueDate: assignment?.dueDate ?? '',
    status: statusOf(row.isActive, assignment, submissions, today),
    timesRedone: assignment?.redoCount ?? 0,
    dateLogged: (row.createdAt ?? item.createdAt).slice(0, 10),
    backend: {
      recommendationId: row.id,
      assignmentId: assignment?.id,
      assignmentStatus: assignment?.status,
      pendingSubmissionId: pending?.id,
      holderName: nameOfPerson(assignment?.responsibleUser),
      escalated: assignment?.status === 'ESCALATED',
      events: eventsOf(code, history, submissions),
    },
  };
}

async function historyOf(recommendationId: string): Promise<AssignmentHistory | null> {
  try {
    return await server.get<AssignmentHistory>(`/recommendations/${recommendationId}/assignments`);
  } catch {
    return null;
  }
}

export async function submissionsOf(assignmentId: string): Promise<BackendSubmission[]> {
  try {
    return await server.get<BackendSubmission[]>(`/recommendations/assignments/${assignmentId}/completion-submissions`);
  } catch {
    return [];
  }
}

// Every recommendation on one case, with its assignment and submissions.
export async function caseRecommendations(item: CaseResponse, lookups: CaseLookups) {
  const rows = await server.get<CaseRecommendation[]>(`/recommendations/cases/${item.id}`);
  return Promise.all(
    rows.map(async (row, index) => {
      const history = await historyOf(row.id);
      const assignment = currentAssignment(history);
      const submissions = assignment && assignment.status !== 'PENDING_ACCEPTANCE' ? await submissionsOf(assignment.id) : [];
      return toStoredRecommendation(item, row, index, history, submissions, lookups);
    }),
  );
}

// Every recommendation on the cases the person can see. Drafts are not sent yet, so they are left out.
// The backend has no list across cases yet, so this goes case by case.
export async function getBackendRecommendations(): Promise<StoredRecommendation[]> {
  const [cases, lookups] = await Promise.all([server.getAll<CaseResponse>('/cases'), caseLookups()]);
  const lists = await Promise.all(
    cases.filter((item) => item.status !== 'DRAFT').map((item) => caseRecommendations(item, lookups)),
  );
  return lists.flat();
}

async function caseByNumber(caseNumber: string): Promise<CaseResponse | undefined> {
  const found = await server.getAll<CaseResponse>('/cases', { search: caseNumber });
  return found.find((item) => item.caseNumber === caseNumber && item.status !== 'DRAFT');
}

// The recommendations of one case, found by its number. Pages about one case use this rather
// than loading every case's recommendations.
export async function getBackendRecommendationsOfCase(caseNumber: string): Promise<StoredRecommendation[]> {
  const item = await caseByNumber(caseNumber);
  if (!item) return [];
  return caseRecommendations(item, await caseLookups());
}

export async function getBackendRecommendationByCode(code: string) {
  const item = await caseByNumber(caseNumberOfCode(code));
  if (!item) return null;
  const list = await caseRecommendations(item, await caseLookups());
  return list.find((entry) => entry.code === code) ?? null;
}

// How an assignment came about: the first one at the review, a holder moving it up or down,
// or the Chair or PCN coordinator giving it to someone else.
function handOverAction(assignment: BackendAssignment, all: BackendAssignment[]): RecommendationEvent['action'] {
  const previous = all.find((item) => item.id === assignment.previousAssignmentId);
  if (!previous) return 'released';
  if (assignment.assignedBy !== previous.responsibleUserId) return 'reassigned';
  const from = levelOrder.indexOf(LEVEL[previous.targetLevel]);
  const to = levelOrder.indexOf(LEVEL[assignment.targetLevel]);
  return to < from ? 'de-escalated' : 'escalated';
}

// The history of a recommendation, as MPDSR's events: each assignment, acceptance, decline,
// "done" submission and the Chair's decision.
export function eventsOf(
  code: string,
  history: AssignmentHistory | null,
  submissions: BackendSubmission[],
): RecommendationEvent[] {
  const events: RecommendationEvent[] = [];
  const all = history?.assignments ?? [];
  for (const assignment of all) {
    const holder = nameOfPerson(assignment.responsibleUser) || 'the responsible person';
    events.push({
      id: `${assignment.id}-assigned`,
      code,
      at: assignment.createdAt,
      byUserId: assignment.assignedBy,
      byName: nameOfPerson(assignment.assigner),
      action: handOverAction(assignment, all),
      fromStatus: assignment.previousAssignmentId ? 'Overdue' : 'Pending review',
      toStatus: 'Pending acceptance',
      note: [`Assigned to ${holder}, due ${assignment.dueDate}.`, assignment.reassignmentReason ?? ''].filter(Boolean).join(' '),
    });
    if (assignment.acceptedAt) {
      events.push({
        id: `${assignment.id}-accepted`,
        code,
        at: assignment.acceptedAt,
        byUserId: assignment.acceptedBy ?? '',
        byName: nameOfPerson(assignment.acceptedByUser),
        action: 'accepted',
        fromStatus: 'Pending acceptance',
        toStatus: 'In progress',
        note: '',
      });
    }
    if (assignment.declinedAt) {
      events.push({
        id: `${assignment.id}-declined`,
        code,
        at: assignment.declinedAt,
        byUserId: assignment.declinedBy ?? '',
        byName: nameOfPerson(assignment.declinedByUser),
        action: 'declined',
        fromStatus: 'Pending acceptance',
        toStatus: 'Overdue',
        note: assignment.declineReason ?? '',
      });
    }
  }
  for (const submission of submissions) {
    events.push({
      id: `${submission.id}-submitted`,
      code,
      at: submission.submittedAt,
      byUserId: submission.submittedBy,
      action: 'marked-done',
      fromStatus: 'In progress',
      toStatus: 'Pending approval',
      note: submission.completionSummary,
    });
    if (submission.reviewedAt && submission.status !== 'PENDING') {
      const verified = submission.status === 'VERIFIED';
      events.push({
        id: `${submission.id}-reviewed`,
        code,
        at: submission.reviewedAt,
        byUserId: submission.reviewedBy ?? '',
        action: verified ? 'approved' : 'rejected',
        fromStatus: 'Pending approval',
        toStatus: verified ? 'Closed' : 'In progress',
        note: submission.reviewRemarks ?? '',
      });
    }
  }
  return events.sort((a, b) => a.at.localeCompare(b.at));
}

export async function getBackendRecommendationEvents(code: string): Promise<RecommendationEvent[]> {
  const found = await getBackendRecommendationByCode(code);
  if (!found) return [];
  const history = await historyOf(found.backend.recommendationId);
  const assignment = currentAssignment(history);
  const submissions = assignment ? await submissionsOf(assignment.id) : [];
  return eventsOf(code, history, submissions);
}

// Evidence files sent with the "done" submissions. Only the assigned person can submit, so the
// uploader is the current holder.
export async function getBackendEvidence(code: string): Promise<EvidenceFile[]> {
  const found = await getBackendRecommendationByCode(code);
  const assignmentId = found?.backend.assignmentId;
  if (!found || !assignmentId) return [];
  return evidenceOf(code, await submissionsOf(assignmentId), found.backend.holderName);
}

export function evidenceOf(code: string, submissions: BackendSubmission[], holderName?: string): EvidenceFile[] {
  return submissions.flatMap((submission) =>
    submission.evidence.map((file) => ({
      id: file.id,
      code,
      fileName: file.originalFilename,
      type: file.contentType,
      size: file.sizeBytes,
      at: file.uploadedAt,
      byUserId: submission.submittedBy,
      byName: holderName,
      backendId: file.id,
    })),
  );
}

// A short-lived download link for one evidence file. Asked for only when the file is opened.
export async function evidenceDownloadUrl(evidenceId: string): Promise<string> {
  const reply = await server.get<{ downloadUrl: string }>(
    `/recommendations/completion-evidence/${evidenceId}/download-url`,
  );
  return reply.downloadUrl;
}

export async function acceptAssignment(assignmentId: string): Promise<void> {
  await server.post(`/recommendations/assignments/${assignmentId}/accept`, {});
}

export async function declineAssignment(assignmentId: string, reason: string): Promise<void> {
  await server.post(`/recommendations/assignments/${assignmentId}/decline`, { reason });
}

// The people a recommendation can go to at a level (for escalating or de-escalating).
export async function peopleForMove(recommendationId: string, level: Level): Promise<EligiblePerson[]> {
  try {
    return await server.get<EligiblePerson[]>(`/recommendations/${recommendationId}/eligible-assignees`, {
      targetLevel: TARGET_LEVEL[level],
    });
  } catch {
    return [];
  }
}

// The holder escalates or de-escalates the work, with a reason. At sub-county and county the new
// person must accept it; at facility and community it starts straight away.
export async function moveBackendRecommendation(
  recommendation: StoredRecommendation,
  level: Level,
  personId: string,
  reason: string,
): Promise<void> {
  const assignmentId = recommendation.backend?.assignmentId;
  if (!assignmentId) throw new Error('This recommendation has no assignment.');
  const [item, tree] = await Promise.all([
    server.get<CaseResponse>(`/cases/${recommendation.issueId}`),
    getBackendPlaceTree(),
  ]);
  await server.post(`/recommendations/assignments/${assignmentId}/move`, {
    targetLevel: TARGET_LEVEL[level],
    ...targetPlace(level, item, tree.locations),
    responsibleUserId: personId,
    reason,
  });
}

// Overdue work goes to a new person, at any level, with a new completion date. The backend makes
// the new person accept it (sub-county and county) and keeps the old assignment in the history.
export async function reassignBackendRecommendation(
  recommendation: StoredRecommendation,
  level: Level,
  personId: string,
  dueDate: string,
  reason: string,
): Promise<void> {
  const assignmentId = recommendation.backend?.assignmentId;
  if (!assignmentId) throw new Error('This recommendation has no assignment.');
  const [item, tree] = await Promise.all([
    server.get<CaseResponse>(`/cases/${recommendation.issueId}`),
    getBackendPlaceTree(),
  ]);
  await server.post(`/recommendations/assignments/${assignmentId}/reassign`, {
    targetLevel: TARGET_LEVEL[level],
    ...targetPlace(level, item, tree.locations),
    responsibleUserId: personId,
    reason,
    dueDate,
  });
}

// The holder marks the work as done: a summary of what was done and, if any, the evidence file.
// The backend keeps it as a submission waiting for the Facility MPDSR Chair.
export const MIN_COMPLETION_SUMMARY = 10;

export async function submitBackendCompletion(
  recommendation: StoredRecommendation,
  summary: string,
  evidence: File | null,
): Promise<void> {
  const assignmentId = recommendation.backend?.assignmentId;
  if (!assignmentId) throw new Error('This recommendation has no assignment.');
  const text = summary.trim();
  if (text.length < MIN_COMPLETION_SUMMARY) {
    throw new Error(`Describe what was done in at least ${MIN_COMPLETION_SUMMARY} characters.`);
  }
  const form = new FormData();
  form.append('completionSummary', text);
  if (evidence) form.append('files', evidence, evidence.name);
  await server.upload(`/recommendations/assignments/${assignmentId}/completion-submissions`, form);
}

// The Chair approves (verifies) the work, which closes the recommendation, or rejects (returns) it
// with a reason, which sends it back to the holder.
export async function decideBackendCompletion(
  recommendation: StoredRecommendation,
  decision: 'approve' | 'reject',
  reason: string,
): Promise<void> {
  const submissionId = recommendation.backend?.pendingSubmissionId;
  if (!submissionId) throw new Error('There is no completed work waiting for a decision.');
  const remarks = reason.trim();
  await server.post(
    `/recommendations/completion-submissions/${submissionId}/verify`,
    decision === 'approve'
      ? { decision: 'VERIFY', ...(remarks ? { optionalRemarks: remarks } : {}) }
      : { decision: 'RETURN', remarks },
  );
}
