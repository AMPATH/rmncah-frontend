import { server } from '../../../api/backendApi';
import { ApiError } from '../../../api/apiClient';
import { getBackendPlaceTree } from '../../../auth/backendLocations';
import { getCausesOfDeath } from './causeService';
import { getBackendFactors } from './contributingFactorService';
import { caseToIssue, issueToCaseRequest, type CaseLookups } from '../utils/caseMapping';
import type { CaseResponse } from '../types/backendCase.types';
import type { NewIssue, StoredIssue } from './issueService';
import type { IssueChanges } from './issueEditService';

// MPDSR cases on the backend (/cases). The screens keep working with issues; these turn
// them into backend cases and back, using the causes, factors and places the backend knows.

let lookups: Promise<CaseLookups> | null = null;

async function loadLookups(): Promise<CaseLookups> {
  const [causes, factors, tree] = await Promise.all([getCausesOfDeath(), getBackendFactors(), getBackendPlaceTree()]);
  const places = tree.locations
    .filter((place) => place.type === 'facility' || place.type === 'community-unit')
    .map((place) => ({ id: place.id, name: place.name, kind: place.type as 'facility' | 'community-unit' }));
  return { causes, factors, places };
}

// Loaded once and shared; tried again after a failure.
export function caseLookups(): Promise<CaseLookups> {
  if (!lookups) {
    lookups = loadLookups().catch((error: unknown) => {
      lookups = null;
      throw error;
    });
  }
  return lookups;
}

function cannotSend(missing: string[]): ApiError {
  return new ApiError(400, `This case can't be sent yet. Missing: ${missing.join(', ')}.`);
}

// Every case the backend shows for the place the person is working at.
export async function getBackendCases(): Promise<StoredIssue[]> {
  const [cases, found] = await Promise.all([server.getAll<CaseResponse>('/cases'), caseLookups()]);
  return cases.map((item) => caseToIssue(item, found));
}

export async function getBackendCase(id: string): Promise<StoredIssue> {
  const [item, found] = await Promise.all([server.get<CaseResponse>(`/cases/${id}`), caseLookups()]);
  return caseToIssue(item, found);
}

export async function createBackendCase(issue: NewIssue): Promise<StoredIssue> {
  const found = await caseLookups();
  const mapping = issueToCaseRequest(issue, found);
  if (!mapping.ok) throw cannotSend(mapping.missing);
  return caseToIssue(await server.post<CaseResponse>('/cases', mapping.request), found);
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
  const item = await server.patch<CaseResponse>(`/cases/${issue.id}`, caseUpdateBody(issue, changes, found));
  return caseToIssue(item, found);
}

export async function archiveBackendCase(issue: StoredIssue): Promise<StoredIssue> {
  await server.delete(`/cases/${issue.id}`);
  return { ...issue, cancelled: true };
}
