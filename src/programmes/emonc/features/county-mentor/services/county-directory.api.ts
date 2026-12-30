import { listSubCounties } from '../../../../../app/admin/services/platformApi.ts'
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { clampPercent } from '../../../services/percent.ts'
import { countyMenteesApi } from './county-mentees.api.ts'
import type { CountyMenteeRecord } from './county-mentees.api.ts'
import { getAcceptedPeople } from './pending-invitations.api.ts'
import type { PendingInvitation } from './pending-invitations.api.ts'

export interface CountyCohort {
  id: string
  name: string
  description: string
  status: string
  startDate: string
  endDate: string
  facilityId: string
  facility: string
  mentorId: string
  mentorName: string
  members: CountyMenteeRecord[]
  menteeCount: number
  progress: number | null
}

export interface CountyMentor {
  id: string
  name: string
  email: string
  isDeactivated: boolean
  cohorts: CountyCohort[]
  activeCohorts: number
  menteeCount: number
  progress: number | null
}

export interface CountyMentee {
  id: string
  name: string
  email: string
  record: CountyMenteeRecord | null
  cohort: CountyCohort | null
}

export interface CountyFacility {
  id: string
  name: string
  mflCode: string
  level: string
  subCounty: string
  cohorts: CountyCohort[]
  activeCohorts: number
  mentorCount: number
  menteeCount: number
  progress: number | null
}

export interface CountyDirectory {
  cohorts: CountyCohort[]
  facilities: CountyFacility[]
  hasAllFacilities: boolean
  mentors: CountyMentor[]
  mentees: CountyMentee[]
  progress: number | null
}

export interface ApiFacility {
  id: string
  name: string
  subCountyId: string
  mflCode?: string | null
  level?: string | null
}

export interface ApiCohort {
  id: string
  name: string
  description?: string | null
  status: string
  startDate?: string | null
  endDate?: string | null
  mentorId: string
  facility?: ApiFacility | null
  mentor?: { firstName: string; lastName: string; email: string } | null
}

export function hasLeft(record: CountyMenteeRecord): boolean {
  return ['TRANSFERRED', 'REMOVED'].includes(record.membership.status)
}

const countCurrent = (records: CountyMenteeRecord[]) =>
  new Set(records.filter((record) => !hasLeft(record)).map((record) => record.id)).size

function averageProgress(records: CountyMenteeRecord[]): number | null {
  const modules = records.flatMap((record) => record.modules)
  if (modules.length === 0) return null
  const total = modules.reduce((sum, module) => sum + clampPercent(module.progressPercentage), 0)
  return Math.round(total / modules.length)
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

function isBetter(a: CountyMenteeRecord, b: CountyMenteeRecord): boolean {
  const rank = (record: CountyMenteeRecord) =>
    ({ ACTIVE: 0, PAUSED: 1, COMPLETED: 2 })[record.membership.status] ?? 3
  if (rank(a) !== rank(b)) return rank(a) < rank(b)
  return (a.membership.assignedAt ?? '') > (b.membership.assignedAt ?? '')
}

export function buildDirectory(
  cohortList: ApiCohort[],
  records: CountyMenteeRecord[],
  accepted: { mentors: PendingInvitation[]; mentees: PendingInvitation[] },
  facilityList: ApiFacility[] | null,
  subCounties: { id: string; name: string }[],
): CountyDirectory {
  const cohorts = cohortList
    .map((cohort): CountyCohort => {
      const members = records.filter((record) => record.cohort.id === cohort.id)
      return {
        id: cohort.id,
        name: cohort.name,
        description: cohort.description ?? '',
        status: cohort.status,
        startDate: cohort.startDate ?? '',
        endDate: cohort.endDate ?? '',
        facilityId: cohort.facility?.id ?? '',
        facility: cohort.facility?.name ?? '',
        mentorId: cohort.mentorId,
        mentorName: cohort.mentor ? `${cohort.mentor.firstName} ${cohort.mentor.lastName}`.trim() : 'Deactivated mentor',
        members,
        menteeCount: countCurrent(members),
        progress: averageProgress(members),
      }
    })
    .sort(byName)

  const mentors = new Map<string, CountyMentor>()
  const addMentor = (id: string, name: string, email: string, isDeactivated: boolean) => {
    if (mentors.has(id)) return
    const own = cohorts.filter((cohort) => cohort.mentorId === id)
    const members = own.flatMap((cohort) => cohort.members)
    mentors.set(id, {
      id,
      name,
      email,
      isDeactivated,
      cohorts: own,
      activeCohorts: own.filter((cohort) => cohort.status === 'ACTIVE').length,
      menteeCount: countCurrent(members),
      progress: averageProgress(members),
    })
  }
  cohortList.forEach(({ mentorId, mentor }) =>
    addMentor(
      mentorId,
      mentor ? `${mentor.firstName} ${mentor.lastName}`.trim() : 'Deactivated mentor',
      mentor?.email ?? '',
      !mentor,
    ),
  )
  accepted.mentors.forEach((person) => addMentor(person.userId, person.name, person.email, false))

  const current = new Map<string, CountyMenteeRecord>()
  records.forEach((record) => {
    const other = current.get(record.id)
    if (!other || isBetter(record, other)) current.set(record.id, record)
  })
  const mentees = [...current.values()].map(
    (record): CountyMentee => ({
      id: record.id,
      name: record.fullName.trim(),
      email: record.email,
      record,
      cohort: cohorts.find((cohort) => cohort.id === record.cohort.id) ?? null,
    }),
  )
  accepted.mentees
    .filter((person) => !current.has(person.userId))
    .forEach((person) =>
      mentees.push({ id: person.userId, name: person.name, email: person.email, record: null, cohort: null }),
    )

  const facilities = new Map<string, CountyFacility>()
  ;[...(facilityList ?? []), ...cohortList.map((cohort) => cohort.facility)].forEach((facility) => {
    if (!facility || facilities.has(facility.id)) return
    const own = cohorts.filter((cohort) => cohort.facilityId === facility.id)
    const members = own.flatMap((cohort) => cohort.members)
    facilities.set(facility.id, {
      id: facility.id,
      name: facility.name,
      mflCode: facility.mflCode ?? '',
      level: facility.level ?? '',
      subCounty: subCounties.find((item) => item.id === facility.subCountyId)?.name ?? '',
      cohorts: own,
      activeCohorts: own.filter((cohort) => cohort.status === 'ACTIVE').length,
      mentorCount: new Set(own.map((cohort) => cohort.mentorId)).size,
      menteeCount: countCurrent(members),
      progress: averageProgress(members),
    })
  })

  return {
    cohorts,
    facilities: [...facilities.values()].sort(byName),
    hasAllFacilities: facilityList !== null,
    mentors: [...mentors.values()].sort(byName),
    mentees: mentees.sort(byName),
    progress: averageProgress(records),
  }
}

async function getActiveFacilities(assignmentId: string): Promise<ApiFacility[]> {
  const getPage = (page: number) =>
    backendRequest<ApiFacility[]>(`/facilities/emonc?page=${page}&limit=100`, {
      headers: { 'x-organization-assignment-id': assignmentId },
    })
  const first = await getPage(1)
  const totalPages = first.meta?.totalPages ?? 1
  const rest = await Promise.all(Array.from({ length: totalPages - 1 }, (_, index) => getPage(index + 2)))
  return [first, ...rest].flatMap((reply) => reply.data)
}

export async function getCountyDirectory(
  assignmentId: string,
  countyId: string,
  userId: string,
): Promise<CountyDirectory> {
  const [{ data: allCohorts }, subCounties, report, accepted, facilities] = await Promise.all([
    backendRequest<ApiCohort[]>('/emonc/cohorts'),
    listSubCounties(countyId),
    countyMenteesApi.getMentees(assignmentId),
    getAcceptedPeople(userId).catch(() => ({ mentors: [], mentees: [] })),
    getActiveFacilities(assignmentId).catch(() => null),
  ])

  const subCountyIds = new Set(subCounties.map((item) => item.id))
  const cohorts = allCohorts.filter((cohort) => cohort.facility && subCountyIds.has(cohort.facility.subCountyId))

  return buildDirectory(cohorts, report.mentees, accepted, facilities, subCounties)
}
