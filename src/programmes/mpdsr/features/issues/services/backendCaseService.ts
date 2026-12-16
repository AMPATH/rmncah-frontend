import { server } from '../../../api/backendApi';
import { ApiError } from '../../../api/apiClient';
import { getBackendPlaceTree } from '../../../auth/backendLocations';
import { getWorkingPlaceId } from '../../../api/workingPlace';
import { getCausesOfDeath } from './causeService';
import { getBackendFactors } from './contributingFactorService';
import { caseToIssue, issueToCaseRequest, type CaseLookups } from '../utils/caseMapping';
import { DELAY_OF_LEVEL, delaysWithoutText, textsByLevel } from '../utils/recommendationTexts';
import type { BackendFactor, CaseFactor, CaseResponse, CaseRecommendation } from '../types/backendCase.types';
import type { NewIssue, StoredIssue } from './issueService';
import type { IssueChanges } from './issueEditService';

// MPDSR cases on the backend (/cases). The screens keep working with issues; these turn
// them into backend cases and back, using the causes, factors and places the backend knows.

// Kept for one working place: the place lists differ from place to place.
let lookups: { place: string; found: Promise<CaseLookups> } | null = null;

async function loadLookups(): Promise<CaseLookups> {
  const [causes, factors, tree] = await Promise.all([getCausesOfDeath(), getBackendFactors(), getBackendPlaceTree()]);
  const places = tree.locations
    .filter((place) => place.type === 'facility' || place.type === 'community-unit')
    .map((place) => ({ id: place.id, name: place.name, kind: place.type as 'facility' | 'community-unit' }));
  return { causes, factors, places };
}

// Loaded once per working place and shared; tried again after a failure.
export function caseLookups(): Promise<CaseLookups> {
  const place = getWorkingPlaceId();
  if (!lookups || lookups.place !== place) {
    const found = loadLookups().catch((error: unknown) => {
      if (lookups?.found === found) lookups = null;
      throw error;
    });
    lookups = { place, found };
  }
  return lookups.found;
}

function cannotSend(missing: string[]): ApiError {
  return new ApiError(400, `This case can't be sent yet. Missing: ${missing.join(', ')}.`);
}

// Every case the backend shows for the place the person is working at. Drafts are left out:
// they are not sent yet, so nobody can review them.
export async function getBackendCases(): Promise<StoredIssue[]> {
  const [cases, found] = await Promise.all([server.getAll<CaseResponse>('/cases'), caseLookups()]);
  return cases.filter((item) => item.status !== 'DRAFT').map((item) => caseToIssue(item, found));
}

// The ID of the sent case with this number, found with the backend's search rather than by
// loading every case. Undefined when there is none (or it is still a draft).
export async function findBackendCaseId(caseNumber: string): Promise<string | undefined> {
  const found = await server.getAll<CaseResponse>('/cases', { search: caseNumber });
  return found.find((item) => item.caseNumber === caseNumber && item.status !== 'DRAFT')?.id;
}

// A single case leaves out its contributing factors; they come with its recommendations.
// Every active factor has at least one recommendation once the case is sent.
export function factorsFromRecommendations(recommendations: CaseRecommendation[]): CaseFactor[] {
  const factors = new Map<string, CaseFactor>();
  for (const row of recommendations) {
    const factor = row.caseContributingFactor;
    if (!row.isActive || !factor || factor.isActive === false || factors.has(factor.id)) continue;
    factors.set(factor.id, { id: factor.id, contributingFactorId: factor.contributingFactorId, isActive: true, source: factor.source });
  }
  return [...factors.values()];
}

// The wording of the case's live recommendations, by delay ("1st" to its text).
export function textsByDelay(recommendations: CaseRecommendation[], factors: BackendFactor[]): Record<string, string> {
  const texts: Record<string, string> = {};
  for (const row of recommendations) {
    const factor = row.caseContributingFactor;
    if (!row.isActive || !factor || factor.isActive === false) continue;
    const level = factor.contributingFactor?.delayLevel ?? factors.find((item) => item.id === factor.contributingFactorId)?.delayLevel;
    const delay = level ? DELAY_OF_LEVEL[level] : undefined;
    if (delay && !texts[delay]) texts[delay] = row.recommendation;
  }
  return texts;
}

export async function getBackendCase(id: string): Promise<StoredIssue> {
  const [item, recommendations, found] = await Promise.all([
    server.get<CaseResponse>(`/cases/${id}`),
    server.get<CaseRecommendation[]>(`/recommendations/cases/${id}`),
    caseLookups(),
  ]);
  const full = item.contributingFactors ? item : { ...item, contributingFactors: factorsFromRecommendations(recommendations) };
  return { ...caseToIssue(full, found), recommendationTexts: textsByDelay(recommendations, found.factors) };
}

// A new case: saved on the backend as a draft, given its recommendation on each contributing
// factor, then sent to the Chair. Everything is checked first, so a case is only started when
// it can be sent.
export async function createBackendCase(issue: NewIssue, recommendations: { gap: string; text: string }[]): Promise<StoredIssue> {
  const found = await caseLookups();
  const mapping = issueToCaseRequest(issue, found);
  if (!mapping.ok) throw cannotSend(mapping.missing);
  const levelOf = (id: string) => found.factors.find((factor) => factor.id === id)?.delayLevel;
  const levels = (mapping.request.contributingFactorIds ?? []).map(levelOf).filter((level) => level !== undefined);
  if (levels.length === 0) throw cannotSend(['a contributing factor']);
  const texts = textsByLevel(recommendations);
  const missing = delaysWithoutText(levels, texts);
  if (missing.length > 0) throw cannotSend(missing.map((delay) => `a recommendation for the ${delay} delay`));

  // The new draft comes back with its factors and their IDs on the case.
  const draft = await server.post<CaseResponse>('/cases', mapping.request);
  for (const factor of (draft.contributingFactors ?? []).filter((item) => item.isActive !== false)) {
    const level = levelOf(factor.contributingFactorId);
    const text = level ? texts.get(level) : undefined;
    if (!text) continue;
    await server.post(`/recommendations/cases/${draft.id}`, { caseContributingFactorId: factor.id, recommendation: text });
  }
  await server.post(`/cases/${draft.id}/submit`, {});
  return getBackendCase(draft.id);
}

// The backend lets the reporter change the dates, comments, contributing factors and
// details, before the review starts. Place and case type stay as logged.
export function caseUpdateBody(issue: StoredIssue, changes: IssueChanges, found: CaseLookups) {
  const mapping = issueToCaseRequest({ ...issue, ...changes }, found);
  if (!mapping.ok) throw cannotSend(mapping.missing);
  const { request } = mapping;
  return {
    dateOfBirth: request.dateOfBirth,
    notificationDate: request.notificationDate,
    ...(request.comments ? { comments: request.comments } : {}),
    contributingFactorIds: request.contributingFactorIds ?? [],
    details: request.details,
  };
}

export async function updateBackendCase(issue: StoredIssue, changes: IssueChanges): Promise<StoredIssue> {
  const found = await caseLookups();
  await server.patch<CaseResponse>(`/cases/${issue.id}`, caseUpdateBody(issue, changes, found));
  return getBackendCase(issue.id);
}

export async function archiveBackendCase(issue: StoredIssue): Promise<StoredIssue> {
  await server.delete(`/cases/${issue.id}`);
  return { ...issue, cancelled: true };
}
