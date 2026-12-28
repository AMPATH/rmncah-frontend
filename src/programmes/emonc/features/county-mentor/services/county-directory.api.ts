import { listSubCounties } from '../../../../../app/admin/services/platformApi.ts'
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'
import { clampPercent } from '../../../services/percent.ts'
import { countyMenteesApi } from './county-mentees.api.ts'
import type { CountyMenteeRecord } from './county-mentees.api.ts'
import { getAcceptedPeople } from './pending-invitations.api.ts'
import type { PendingInvitation } from './pending-invitations.api.ts'

// One picture of the county: its cohorts, who mentors them and who learns in them.
// The Overview, Mentors, Mentees and Cohorts pages all use it, so their numbers agree.

export interface CountyCohort {
  id: string
  name: string
  description: string
  status: string
  startDate: string
  endDate: string
  facility: string
  mentorId: string
  mentorName: string
  // Everyone who was ever in the cohort. menteeCount leaves out those who moved or were removed.
  members: CountyMenteeRecord[]
  menteeCount: number
  // null means no progress is recorded yet.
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
  // Their current cohort membership. null means they accepted but have no cohort yet.
  record: CountyMenteeRecord | null
  cohort: CountyCohort | null
}

export interface CountyDirectory {
  cohorts: CountyCohort[]
  mentors: CountyMentor[]
  mentees: CountyMentee[]
  progress: number | null
}

export interface ApiCohort {
  id: string
  name: string
  description?: string | null
  status: string
  startDate?: string | null
  endDate?: string | null
  mentorId: string
  facility?: { name: string; subCountyId: string } | null
  // Missing when the mentor's account was deactivated.
  mentor?: { firstName: string; lastName: string; email: string } | null
}

export function hasLeft(record: CountyMenteeRecord): boolean {
  return ['TRANSFERRED', 'REMOVED'].includes(record.membership.status)
}

const countCurrent = (records: CountyMenteeRecord[]) =>
  new Set(records.filter((record) => !hasLeft(record)).map((record) => record.id)).size

// The average of every module of these mentees, the same way the county report works it out.
function averageProgress(records: CountyMenteeRecord[]): number | null {
  const modules = records.flatMap((record) => record.modules)
  if (modules.length === 0) return null
  const total = modules.reduce((sum, module) => sum + clampPercent(module.progressPercentage), 0)
  return Math.round(total / modules.length)
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

// An active membership comes first, then paused, then the newest of the others.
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
  // Mentors who accepted the invitation but have no cohort yet.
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

  return {
    cohorts,
    mentors: [...mentors.values()].sort(byName),
    mentees: mentees.sort(byName),
    progress: averageProgress(records),
  }
}

export async function getCountyDirectory(
  assignmentId: string,
  countyId: string,
  userId: string,
): Promise<CountyDirectory> {
  const [{ data: allCohorts }, subCounties, report, accepted] = await Promise.all([
    backendRequest<ApiCohort[]>('/emonc/cohorts'),
    listSubCounties(countyId),
    countyMenteesApi.getMentees(assignmentId),
    // The pages still work if this extra list can't be loaded.
    getAcceptedPeople(userId).catch(() => ({ mentors: [], mentees: [] })),
  ])

  // The backend returns the cohorts of every county, so keep only those in this county.
  const subCountyIds = new Set(subCounties.map((item) => item.id))
  const cohorts = allCohorts.filter((cohort) => cohort.facility && subCountyIds.has(cohort.facility.subCountyId))

  return buildDirectory(cohorts, report.mentees, accepted)
}
