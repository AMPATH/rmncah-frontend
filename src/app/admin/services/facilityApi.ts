import { backendRequest } from '../../auth/services/authApi';

// Facilities and their Community Units, against the backend's /facilities and /community-units routes.
// Reading needs platform.facilities.read; each change needs its own platform.facilities.* permission.

export const facilityLevels = ['Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6'] as const;
export const facilityTypes = [
  'Dispensary',
  'Medical Clinic',
  'Health Centre',
  'Nursing Home',
  'Sub-County Hospital',
  'County Referral Hospital',
  'National Referral Hospital',
] as const;
export const facilityOwnerships = ['Public', 'Private', 'Faith Based', 'NGO', 'Other'] as const;

export type FacilityLevel = (typeof facilityLevels)[number];
export type FacilityType = (typeof facilityTypes)[number];
export type FacilityOwnership = (typeof facilityOwnerships)[number];

export interface Facility {
  id: string;
  name: string;
  mflCode: string;
  level: FacilityLevel;
  type: FacilityType | null;
  ownership: FacilityOwnership | null;
  isActive: boolean;
  subCountyId: string;
  subCounty?: {
    id: string;
    name: string;
    code?: string;
    countyId?: string;
    county?: { id: string; name: string; code?: string } | null;
  } | null;
}

export type StatusFilter = 'active' | 'inactive' | 'all';

export interface FacilityFilters {
  search: string;
  countyId: string;
  subCountyId: string;
  level: string;
  ownership: string;
  status: StatusFilter;
}

export const noFacilityFilters: FacilityFilters = {
  search: '',
  countyId: '',
  subCountyId: '',
  level: '',
  ownership: '',
  status: 'active',
};

export interface PageOf<T> {
  items: T[];
  total: number;
}

// One page of the list; the backend gives at most 100 a page.
export async function listFacilityPage(filters: FacilityFilters, page: number, limit: number): Promise<PageOf<Facility>> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit), status: filters.status });
  if (filters.search.trim()) query.set('search', filters.search.trim());
  if (filters.countyId) query.set('countyId', filters.countyId);
  if (filters.subCountyId) query.set('subCountyId', filters.subCountyId);
  if (filters.level) query.set('level', filters.level);
  if (filters.ownership) query.set('ownership', filters.ownership);
  const reply = await backendRequest<Facility[]>(`/facilities?${query}`);
  return { items: reply.data ?? [], total: reply.meta?.total ?? reply.data?.length ?? 0 };
}

export const getFacility = async (id: string) => (await backendRequest<Facility>(`/facilities/${id}`)).data;

// What the form sends. Type and ownership are optional; status is changed with activate/deactivate.
export interface FacilityDraft {
  name: string;
  mflCode: string;
  subCountyId: string;
  level: FacilityLevel | '';
  type: FacilityType | '';
  ownership: FacilityOwnership | '';
  isActive: boolean;
}

function body(draft: FacilityDraft) {
  return {
    name: draft.name.trim(),
    mflCode: draft.mflCode.trim(),
    subCountyId: draft.subCountyId,
    level: draft.level,
    ...(draft.type ? { type: draft.type } : {}),
    ...(draft.ownership ? { ownership: draft.ownership } : {}),
  };
}

export async function createFacility(draft: FacilityDraft) {
  const reply = await backendRequest<Facility>('/facilities', {
    method: 'POST',
    body: JSON.stringify({ ...body(draft), isActive: draft.isActive }),
  });
  return reply.data;
}

// Sends only what changed, so an unchanged MFL code is never checked again.
export async function updateFacility(facility: Facility, draft: FacilityDraft) {
  const next = body(draft);
  const changes: Record<string, unknown> = {};
  if (next.name !== facility.name) changes.name = next.name;
  if (next.mflCode !== facility.mflCode) changes.mflCode = next.mflCode;
  if (next.subCountyId !== facility.subCountyId) changes.subCountyId = next.subCountyId;
  if (next.level !== facility.level) changes.level = next.level;
  if ((draft.type || null) !== facility.type) changes.type = draft.type || null;
  if ((draft.ownership || null) !== facility.ownership) changes.ownership = draft.ownership || null;
  if (Object.keys(changes).length === 0) return facility;
  const reply = await backendRequest<Facility>(`/facilities/${facility.id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  return reply.data;
}

export interface DeactivationImpact {
  activeCommunityUnits: number;
  inactiveCommunityUnits: number;
  totalCommunityUnits: number;
  requiresConfirmation: boolean;
  communityUnitsWillRemainUnchanged: boolean;
}

export const getDeactivationImpact = async (id: string) =>
  (await backendRequest<DeactivationImpact>(`/facilities/${id}/deactivation-impact`)).data;

export async function deactivateFacility(id: string, confirm: boolean) {
  await backendRequest(`/facilities/${id}/deactivate`, { method: 'PATCH', body: JSON.stringify({ confirm }) });
}

export async function activateFacility(id: string) {
  await backendRequest(`/facilities/${id}/activate`, { method: 'PATCH' });
}

export interface CommunityUnit {
  id: string;
  name: string;
  code: string | null;
  isActive: boolean;
  facilityId: string;
  facility?: Facility | null;
}

// A facility's units, active and inactive (the first 100).
export async function listUnitsOf(facilityId: string): Promise<PageOf<CommunityUnit>> {
  const query = new URLSearchParams({ facilityId, status: 'all', page: '1', limit: '100' });
  const reply = await backendRequest<CommunityUnit[]>(`/community-units?${query}`);
  return { items: reply.data ?? [], total: reply.meta?.total ?? reply.data?.length ?? 0 };
}

// One change to a record, from the audit log (needs platform.audit_logs.read).
export interface RecordChange {
  id: string;
  action: string;
  description: string | null;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string } | null;
}

export async function listChangesOf(entityType: string, entityId: string): Promise<RecordChange[]> {
  const query = new URLSearchParams({ entityType, entityId, page: '1', limit: '20' });
  const reply = await backendRequest<{ items: RecordChange[] }>(`/audit?${query}`);
  return reply.data?.items ?? [];
}

// Where a facility is: "SABOTI, Trans Nzoia".
export function placeOf(facility: Facility): { subCounty: string; county: string } {
  return { subCounty: facility.subCounty?.name ?? '—', county: facility.subCounty?.county?.name ?? '' };
}

export interface UnitFilters {
  search: string;
  countyId: string;
  subCountyId: string;
  facilityId: string;
  status: StatusFilter;
}

export const noUnitFilters: UnitFilters = { search: '', countyId: '', subCountyId: '', facilityId: '', status: 'active' };

// One page of Community Units. With a status the backend also includes units under inactive facilities.
export async function listUnitPage(filters: UnitFilters, page: number, limit: number): Promise<PageOf<CommunityUnit>> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit), status: filters.status });
  if (filters.search.trim()) query.set('search', filters.search.trim());
  if (filters.countyId) query.set('countyId', filters.countyId);
  if (filters.subCountyId) query.set('subCountyId', filters.subCountyId);
  if (filters.facilityId) query.set('facilityId', filters.facilityId);
  const reply = await backendRequest<CommunityUnit[]>(`/community-units?${query}`);
  return { items: reply.data ?? [], total: reply.meta?.total ?? reply.data?.length ?? 0 };
}

export const getUnit = async (id: string) => (await backendRequest<CommunityUnit>(`/community-units/${id}`)).data;

// Active facilities in a sub-county, for choosing a unit's parent (shown with their MFL code).
export async function listActiveFacilitiesIn(subCountyId: string): Promise<Facility[]> {
  const page = await listFacilityPage({ ...noFacilityFilters, subCountyId, status: 'active' }, 1, 100);
  return page.items;
}

export interface UnitDraft {
  name: string;
  code: string;
  facilityId: string;
}

export async function createUnit(draft: UnitDraft) {
  const reply = await backendRequest<CommunityUnit>('/community-units', {
    method: 'POST',
    body: JSON.stringify({
      facilityId: draft.facilityId,
      name: draft.name.trim(),
      ...(draft.code.trim() ? { code: draft.code.trim() } : {}),
    }),
  });
  return reply.data;
}

// Sends only the name and code if they changed; the parent facility stays as it is.
export async function updateUnit(unit: CommunityUnit, draft: UnitDraft) {
  const changes: Record<string, unknown> = {};
  if (draft.name.trim() !== unit.name) changes.name = draft.name.trim();
  if ((draft.code.trim() || null) !== (unit.code || null)) changes.code = draft.code.trim();
  if (Object.keys(changes).length === 0) return unit;
  const reply = await backendRequest<CommunityUnit>(`/community-units/${unit.id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  return reply.data;
}

export async function setUnitActive(id: string, isActive: boolean) {
  await backendRequest(`/community-units/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) });
}

// The backend's soft delete: the unit is hidden but its records are kept.
export async function removeUnit(id: string) {
  await backendRequest(`/community-units/${id}`, { method: 'DELETE' });
}
