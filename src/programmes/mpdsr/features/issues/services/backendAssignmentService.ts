import { server } from '../../../api/backendApi';
import { ApiError } from '../../../api/apiClient';
import { getBackendPlaceTree } from '../../../auth/backendLocations';
import type { Location } from '../../../auth/locations';
import { DELAY_OF_LEVEL } from '../utils/recommendationTexts';
import type { BackendFactor, CaseRecommendation, CaseResponse } from '../types/backendCase.types';
import type { Classification, Level } from '../types/issue.types';

// Who carries out each recommendation, on the backend. The Chair chooses at the review; the
// backend takes the choice once the review is finalised, as one assignment per recommendation.

export type TargetLevel = 'COUNTY' | 'SUB_COUNTY' | 'FACILITY' | 'COMMUNITY';

export const TARGET_LEVEL: Record<Level, TargetLevel> = {
  community: 'COMMUNITY',
  facility: 'FACILITY',
  'sub-county': 'SUB_COUNTY',
  county: 'COUNTY',
};

const CLASSIFICATION: Record<Classification, string> = {
  immediate: 'IMMEDIATE',
  intermediate: 'INTERMEDIATE',
  'long-term': 'LONG_TERM',
};

export interface EligiblePerson {
  organizationAssignmentId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface PersonOption {
  id: string;
  fullName: string;
  label: string;
}

export type PeopleByLevel = Record<Level, PersonOption[]>;

// The Chair's choice for the recommendations of one delay ("1st", "2nd", "3rd").
export interface AssignmentChoice {
  delay: string;
  classification: Classification | '';
  level: Level | '';
  responsiblePersonId: string;
  dueDate: string;
}

const LEVELS = Object.keys(TARGET_LEVEL) as Level[];

function problem(message: string): ApiError {
  return new ApiError(400, message);
}

// The people the Chair may choose at each level. Eligibility depends on the case, not on the
// recommendation, so any live recommendation of the case answers for all of them.
export async function eligiblePeople(caseId: string): Promise<PeopleByLevel> {
  const people: PeopleByLevel = { community: [], facility: [], 'sub-county': [], county: [] };
  const recommendations = await server.get<CaseRecommendation[]>(`/recommendations/cases/${caseId}`);
  const any = recommendations.find((row) => row.isActive);
  if (!any) return people;
  await Promise.all(
    LEVELS.map(async (level) => {
      try {
        const found = await server.get<EligiblePerson[]>(`/recommendations/${any.id}/eligible-assignees`, {
          targetLevel: TARGET_LEVEL[level],
        });
        people[level] = found.map((person) => {
          const fullName = `${person.firstName} ${person.lastName}`;
          return { id: person.userId, fullName, label: `${fullName} · ${person.email}` };
        });
      } catch {
        // A level that doesn't apply to the case (community, for a facility case) has nobody.
        people[level] = [];
      }
    }),
  );
  return people;
}

// The place a recommendation goes to at a level, as the backend wants it ({ facilityId: … }).
export function targetPlace(level: Level, item: CaseResponse, places: Location[]): Record<string, string> {
  const unit = item.communityUnitId ? places.find((place) => place.id === item.communityUnitId) : undefined;
  const facilityId =
    item.responsibleFacilityId ??
    item.facilityId ??
    places.find((place) => place.type === 'facility' && place.name === unit?.parent)?.id;
  const facility = places.find((place) => place.id === facilityId);
  const subCounty = places.find((place) => place.type === 'sub-county' && place.name === facility?.parent);
  const county = places.find((place) => place.type === 'county' && place.name === subCounty?.parent);
  const ids: Record<Level, [string, string | null | undefined]> = {
    community: ['communityUnitId', item.communityUnitId],
    facility: ['facilityId', facilityId],
    'sub-county': ['subCountyId', subCounty?.id],
    county: ['countyId', county?.id],
  };
  const [field, id] = ids[level];
  if (!id) throw problem(`The case has no ${level} to assign the recommendation to.`);
  return { [field]: id };
}

function delayOf(row: CaseRecommendation, factors: BackendFactor[]): string {
  const factor = row.caseContributingFactor;
  const level =
    factor?.contributingFactor?.delayLevel ?? factors.find((item) => item.id === factor?.contributingFactorId)?.delayLevel;
  return level ? DELAY_OF_LEVEL[level] : '';
}

// Gives every live recommendation of a reviewed case its responsible person, from the Chair's
// choice for its delay. Recommendations already assigned are left as they are, so this can run again.
export async function assignRecommendations(
  caseId: string,
  choices: AssignmentChoice[],
  factors: BackendFactor[],
): Promise<void> {
  const [item, recommendations, tree] = await Promise.all([
    server.get<CaseResponse>(`/cases/${caseId}`),
    server.get<CaseRecommendation[]>(`/recommendations/cases/${caseId}`),
    getBackendPlaceTree(),
  ]);
  const live = recommendations.filter((row) => row.isActive && row.caseContributingFactor?.isActive !== false);
  for (const row of live) {
    const delay = delayOf(row, factors);
    const choice = choices.find((entry) => entry.delay === delay);
    if (!choice || !choice.classification || !choice.level || !choice.responsiblePersonId || !choice.dueDate) {
      throw problem(`Choose the classification, level and responsible person for the ${delay || 'unknown'} delay.`);
    }
    const history = await server.get<{ assignments: unknown[] }>(`/recommendations/${row.id}/assignments`);
    if (history.assignments.length > 0) continue;
    await server.post(`/recommendations/${row.id}/assignments`, {
      classification: CLASSIFICATION[choice.classification],
      targetLevel: TARGET_LEVEL[choice.level],
      ...targetPlace(choice.level, item, tree.locations),
      responsibleUserId: choice.responsiblePersonId,
      dueDate: choice.dueDate,
    });
  }
}
