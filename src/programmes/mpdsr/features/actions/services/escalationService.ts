import { server } from '../../../api/backendApi';
import { TARGET_LEVEL, type EligiblePerson } from '../../issues/services/backendAssignmentService';
import type { Location } from '../../../auth/locations';
import type { Level } from '../../issues/types/issue.types';

// Work escalated to PCN Coordinators: overdue, not accepted in time, or declined. A coordinator
// claims one that nobody has picked up, then reassigns it to a new person with a new due date.

export type EscalationType = 'OVERDUE' | 'UNACCEPTED' | 'DECLINED';

export interface AvailableEscalation {
  id: string;
  assignmentId: string;
  type: EscalationType;
  escalatedAt: string;
  targetLevel: string;
  dueDate: string;
  facilityId: string | null;
  facilityName: string | null;
}

export interface MyEscalation {
  id: string;
  assignmentId: string;
  type: EscalationType;
  escalatedAt: string;
  recommendationId: string;
  recommendation: string;
  caseNumber: string;
  targetLevel: string;
  dueDate: string;
  responsibleUserId: string;
  responsibleUserName: string;
  // Not sent by the backend yet; needed to reassign at a place.
  facilityId?: string | null;
}

export const escalationTypeLabels: Record<EscalationType, string> = {
  OVERDUE: 'Overdue',
  UNACCEPTED: 'Not accepted in time',
  DECLINED: 'Declined',
};

export const getAvailableEscalations = () => server.get<AvailableEscalation[]>('/recommendation-escalations/available');

export const getMyEscalations = () => server.get<MyEscalation[]>('/recommendation-escalations/my');

export const claimEscalation = (escalationId: string) => server.post(`/recommendation-escalations/${escalationId}/claim`, {});

export const eligiblePeople = (recommendationId: string, level: Level) =>
  server.get<EligiblePerson[]>(`/recommendations/${recommendationId}/eligible-assignees`, { targetLevel: TARGET_LEVEL[level] });

// The place to give the work at, worked out from the recommendation's facility.
export function placeAt(level: Level, facilityId: string, locations: Location[]): Record<string, string> | null {
  const facility = locations.find((place) => place.id === facilityId && place.type === 'facility');
  if (level === 'facility') return facility ? { facilityId } : null;
  const subCounty = locations.find((place) => place.type === 'sub-county' && place.name === facility?.parent);
  if (level === 'sub-county') return subCounty ? { subCountyId: subCounty.id } : null;
  const county = locations.find((place) => place.type === 'county' && place.name === subCounty?.parent);
  if (level === 'county') return county ? { countyId: county.id } : null;
  return null;
}

export interface Reassignment {
  level: Level;
  place: Record<string, string>;
  personId: string;
  // Only for overdue work; otherwise the completion date stays as it is.
  dueDate?: string;
  reason: string;
}

export function reassignEscalated(assignmentId: string, change: Reassignment) {
  return server.post(`/recommendations/assignments/${assignmentId}/reassign`, {
    targetLevel: TARGET_LEVEL[change.level],
    ...change.place,
    responsibleUserId: change.personId,
    ...(change.dueDate ? { dueDate: change.dueDate } : {}),
    reason: change.reason,
  });
}
