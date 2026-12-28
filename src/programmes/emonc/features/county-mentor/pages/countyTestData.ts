// Sample backend answers shared by the County Mentor page tests. No real people.

export const countyPlace = {
  organizationAssignmentId: 'county-place',
  level: 'COUNTY',
  place: { id: 'county', name: 'Test' },
  roles: [{ code: 'COUNTY_MENTOR_RH', module: 'EMONC' }],
  permissions: ['emonc.reports.read', 'emonc.reports.export'],
}

const cohort = (id: string, name: string, mentorId: string, mentorName: string | null, subCountyId = 'sub-1') => ({
  id,
  name,
  status: 'ACTIVE',
  mentorId,
  facility: { id: `facility-${subCountyId}`, name: 'Test Facility', subCountyId },
  ...(mentorName ? { mentor: { firstName: mentorName, lastName: 'Mentor', email: `${mentorId}@example.org` } } : {}),
})

const member = (id: string, cohortId: string, progress: number, status = 'ACTIVE') => ({
  id,
  fullName: `Mentee ${id}`,
  email: `${id}@example.org`,
  phoneNumber: null,
  accountStatus: 'ACTIVE',
  membership: { id: `${id}-${cohortId}`, status, assignedAt: '2026-10-01' },
  cohort: { id: cohortId, name: `Cohort ${cohortId}` },
  facility: { name: 'Test Facility' },
  summary: {
    totalModules: 1,
    completedModules: 0,
    inProgressModules: 1,
    notStartedModules: 0,
    averageProgressPercentage: progress,
    totalAssessmentAttempts: 0,
    passedAttempts: 0,
    failedAttempts: 0,
  },
  modules: [
    { progressId: `${id}-${cohortId}`, module: { title: 'Test module' }, progressPercentage: progress, status: 'IN_PROGRESS', assessments: [] },
  ],
})

const invited = (id: string, name: string, extra = {}) => ({
  id,
  firstName: name,
  lastName: 'Invited',
  email: `${id}@example.org`,
  status: 'ACTIVE',
  createdBy: 'county-1',
  ...extra,
})

export const answers: Record<string, unknown> = {
  '/facilities/emonc': [
    { id: 'facility-sub-1', name: 'Test Facility', subCountyId: 'sub-1', level: 'LEVEL_4' },
    { id: 'facility-new', name: 'Not reached yet', subCountyId: 'sub-1', level: 'LEVEL_3' },
  ],
  '/sub-counties': [{ id: 'sub-1', name: 'Test sub-county' }],
  '/emonc/cohorts': [
    cohort('high', 'Cohort high', 'm1', 'High'),
    cohort('low', 'Cohort low', 'm2', 'Low'),
    // Its mentor was deactivated, so the backend sends no name.
    cohort('empty', 'Cohort empty', 'm4', null),
    cohort('far', 'Cohort of another county', 'm9', 'Far', 'sub-9'),
  ],
  '/emonc/reports/county/mentees': {
    county: {},
    // "a" moved from the low cohort to the high one.
    mentees: [member('a', 'low', 10, 'TRANSFERRED'), member('a', 'high', 90), member('b', 'low', 10)],
  },
  '/mentors': [
    invited('m1', 'Already'),
    invited('m3', 'New'),
    invited('c', 'Waiting'),
    invited('m6', 'Elsewhere', { createdBy: 'county-2' }),
    invited('m7', 'Pending', { status: 'PENDING' }),
  ],
  '/emonc/cohorts/transfers/county': [],
}

export function answer(path: string): Promise<{ data: unknown }> {
  if (path.startsWith('/emonc/mentees')) return Promise.resolve({ data: { data: [{ id: 'c' }] } })
  return Promise.resolve({ data: answers[path.split('?')[0]] ?? [] })
}
