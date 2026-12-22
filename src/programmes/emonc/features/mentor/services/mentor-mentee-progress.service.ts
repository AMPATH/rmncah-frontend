
import { backendRequest } from '../../../../../app/auth/services/authApi.ts'

interface ApiCohort {
  id: string
  name: string
  status: string
  facility?: {
    id?: string
    name?: string
  } | null
}

interface ApiCohortMentee {
  menteeId: string
  mentee?: {
    id: string
    firstName?: string | null
    lastName?: string | null
    email?: string | null
  } | null
}

interface ApiProgress {
  id: string
  menteeId: string
  assignmentId: string
  progressPercentage: number | string | null
  status: string
  startedAt?: string | null
  completedAt?: string | null
  createdAt?: string | null
  updatedAt?: string | null
  mentee?: {
    id: string
    firstName?: string | null
    lastName?: string | null
    email?: string | null
  } | null
  assignment?: {
    cohort?: {
      id?: string
    } | null
  } | null
}

export type MentorMenteeProgressStatus =
  | 'Not started'
  | 'In progress'
  | 'Completed'
  | 'Status unavailable'

export interface MentorMenteeProgress {
  id: string
  menteeId: string
  menteeName: string
  email: string
  cohortIds: string[]
  cohortNames: string[]
  cohortName: string
  facility: string | null
  assignmentId: string | null
  progressPercentage: number | null
  status: MentorMenteeProgressStatus | null
  startedAt: string | null
  completedAt: string | null
  lastUpdated: string | null
}

interface MenteeAccumulator {
  menteeId: string
  menteeName: string
  email: string
  cohorts: Map<string, ApiCohort>
}

async function requestData<T>(
  path: string,
  assignmentId: string,
): Promise<T> {
  const response = await backendRequest<T>(path, {
    headers: {
      'x-organization-assignment-id': assignmentId,
    },
  })
  return response.data
}

function getFullName(
  firstName?: string | null,
  lastName?: string | null,
): string {
  return [firstName, lastName]
    .filter(Boolean)
    .join(' ')
    .trim()
}

function validPercentage(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const percentage = Number(value)

  if (
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    percentage > 100
  ) {
    return null
  }

  return percentage
}

function mapProgressStatus(
  status: string,
): MentorMenteeProgressStatus {
  switch (status) {
    case 'NOT_STARTED':
      return 'Not started'
    case 'IN_PROGRESS':
      return 'In progress'
    case 'COMPLETED':
      return 'Completed'
    default:
      return 'Status unavailable'
  }
}

function getLastUpdated(record: ApiProgress): string | null {
  return record.updatedAt ?? record.createdAt ?? null
}

function createProgressRow(
  record: ApiProgress,
  mentee: MenteeAccumulator,
  cohort: ApiCohort,
): MentorMenteeProgress {
  const recordMenteeName = getFullName(
    record.mentee?.firstName,
    record.mentee?.lastName,
  )

  return {
    id: record.id,
    menteeId: mentee.menteeId,
    menteeName: mentee.menteeName || recordMenteeName || '—',
    email: mentee.email || record.mentee?.email || '',
    cohortIds: [cohort.id],
    cohortNames: [cohort.name],
    cohortName: cohort.name,
    facility: cohort.facility?.name ?? null,
    assignmentId: record.assignmentId,
    progressPercentage: validPercentage(
      record.progressPercentage,
    ),
    status: mapProgressStatus(record.status),
    startedAt: record.startedAt ?? null,
    completedAt: record.completedAt ?? null,
    lastUpdated: getLastUpdated(record),
  }
}

function createNoProgressRow(
  mentee: MenteeAccumulator,
  cohort: ApiCohort,
): MentorMenteeProgress {
  return {
    id: `no-progress:${cohort.id}:${mentee.menteeId}`,
    menteeId: mentee.menteeId,
    menteeName: mentee.menteeName,
    email: mentee.email,
    cohortIds: [cohort.id],
    cohortNames: [cohort.name],
    cohortName: cohort.name,
    facility: cohort.facility?.name ?? null,
    assignmentId: null,
    progressPercentage: null,
    status: null,
    startedAt: null,
    completedAt: null,
    lastUpdated: null,
  }
}

function createMenteeAccumulator(
  menteeId: string,
  firstName?: string | null,
  lastName?: string | null,
  email?: string | null,
): MenteeAccumulator {
  return {
    menteeId,
    menteeName: getFullName(firstName, lastName) || '—',
    email: email ?? '',
    cohorts: new Map<string, ApiCohort>(),
  }
}

export async function getMentorMenteeProgress(
  assignmentId: string,
): Promise<MentorMenteeProgress[]> {
  const [cohorts, progressResponse] = await Promise.all([
    requestData<ApiCohort[]>('/emonc/cohorts/mine', assignmentId),
    requestData<ApiProgress[]>('/emonc/progress/mentor', assignmentId),
  ])

  if (!Array.isArray(cohorts) || !Array.isArray(progressResponse)) {
    throw new Error(
      'The mentor progress response has an unexpected format.',
    )
  }

  const cohortRosters = await Promise.all(
    cohorts.map(async (cohort) => {
      const memberships = await requestData<ApiCohortMentee[]>(
        `/emonc/cohorts/${encodeURIComponent(cohort.id)}/mentees`,
        assignmentId,
      )

      if (!Array.isArray(memberships)) {
        throw new Error(
          `The mentee response for cohort "${cohort.name}" has an unexpected format.`,
        )
      }

      return { cohort, memberships }
    }),
  )

  const cohortMap = new Map(
    cohorts.map((cohort) => [cohort.id, cohort]),
  )

  const mentees = new Map<string, MenteeAccumulator>()

  for (const { cohort, memberships } of cohortRosters) {
    for (const membership of memberships) {
      const mentee = membership.mentee
      const menteeId = mentee?.id ?? membership.menteeId

      if (!menteeId) {
        continue
      }

      let entry = mentees.get(menteeId)

      if (!entry) {
        entry = createMenteeAccumulator(
          menteeId,
          mentee?.firstName,
          mentee?.lastName,
          mentee?.email,
        )

        mentees.set(menteeId, entry)
      }

      entry.cohorts.set(cohort.id, cohort)
    }
  }

  const progressByMenteeAndCohort = new Map<
    string,
    ApiProgress[]
  >()

  for (const record of progressResponse) {
    const cohortId = record.assignment?.cohort?.id

    if (
      !record.id ||
      !record.menteeId ||
      !record.assignmentId ||
      !cohortId
    ) {
      continue
    }

    const cohort = cohortMap.get(cohortId)

    if (!cohort) {
      continue
    }

    let mentee = mentees.get(record.menteeId)

    if (!mentee) {
      mentee = createMenteeAccumulator(
        record.menteeId,
        record.mentee?.firstName,
        record.mentee?.lastName,
        record.mentee?.email,
      )

      mentees.set(record.menteeId, mentee)
    } else {
      if (
        mentee.menteeName === '—' &&
        record.mentee
      ) {
        mentee.menteeName =
          getFullName(
            record.mentee.firstName,
            record.mentee.lastName,
          ) || '—'
      }

      if (!mentee.email && record.mentee?.email) {
        mentee.email = record.mentee.email
      }
    }

    mentee.cohorts.set(cohort.id, cohort)

    const key = `${record.menteeId}:${cohort.id}`
    const records = progressByMenteeAndCohort.get(key) ?? []

    records.push(record)
    progressByMenteeAndCohort.set(key, records)
  }

  const rows: MentorMenteeProgress[] = []

  for (const mentee of mentees.values()) {
    for (const cohort of mentee.cohorts.values()) {
      const key = `${mentee.menteeId}:${cohort.id}`
      const records = progressByMenteeAndCohort.get(key) ?? []

      if (records.length === 0) {
        rows.push(createNoProgressRow(mentee, cohort))
        continue
      }

      for (const record of records) {
        rows.push(createProgressRow(record, mentee, cohort))
      }
    }
  }

  return rows.sort((a, b) => {
    const nameComparison = a.menteeName.localeCompare(b.menteeName)

    if (nameComparison !== 0) {
      return nameComparison
    }

    const cohortComparison = a.cohortName.localeCompare(b.cohortName)

    if (cohortComparison !== 0) {
      return cohortComparison
    }

    return (a.assignmentId ?? '').localeCompare(
      b.assignmentId ?? '',
    )
  })
}
