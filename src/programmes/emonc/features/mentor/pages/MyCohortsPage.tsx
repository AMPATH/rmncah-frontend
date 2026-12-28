import { useEffect, useState } from 'react'
import { Button, InlineNotification } from '@carbon/react'
import { Add } from '@carbon/icons-react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import { RecordLink } from '../../county-mentor/components/shared/DetailParts'
import { PageHeader, PageStatus, ProgressValue, StatTiles, StatusTag } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import { formatDate } from '../../county-mentor/components/shared/labels'
import CohortDetails from '../components/cohorts/CohortDetails'
import CohortForm from '../components/cohorts/CohortForm'
import { hasPassedEnd } from '../components/cohorts/cohortHelpers'
import { createCohort, findMentorAssignmentId, findMentorFacilityId, getMyCohortsWithProgress } from '../services/mentor-cohort.service'
import type { MyCohort } from '../services/mentor-cohort.service'
import { averageOf } from '../services/progressSummary.ts'

// The Mentor's own cohorts: create them, choose the mentees and modules, and plan the sessions.
function MyCohortsPage({ title }: { title: string }) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findMentorAssignmentId(user)
  const facilityId = findMentorFacilityId(user)
  const facilityName = user?.places?.find((item) => item.organizationAssignmentId === assignmentId)?.place?.name ?? null

  const [cohorts, setCohorts] = useState<MyCohort[] | null>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(-1)
  const [creating, setCreating] = useState(false)
  // The learning plans page links here with the cohort to open.
  const [opened, setOpened] = useState<{ id: string; notice: string } | null>(() => {
    const id = new URLSearchParams(window.location.search).get('cohort')
    return id ? { id, notice: '' } : null
  })

  useEffect(() => {
    if (!assignmentId) return
    let cancelled = false
    getMyCohortsWithProgress(assignmentId)
      .then((list) => {
        if (cancelled) return
        setCohorts(list)
        setError('')
      })
      .catch((err: unknown) => {
        // Keep what is already on the page when only a refresh failed.
        if (!cancelled) setError(err instanceof Error ? err.message : 'Please try again.')
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(reloadKey)
      })
    return () => {
      cancelled = true
    }
  }, [assignmentId, reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  if (!assignmentId || !facilityId || !user) {
    return (
      <div className="county-page">
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="No facility assigned"
          subtitle="Your account has no active Mentor role at a facility. Ask your County Mentor to add it."
        />
      </div>
    )
  }

  const list = cohorts ?? []
  const withStatus = (status: string) => list.filter((cohort) => cohort.status === status).length
  const progress = averageOf(list.flatMap((cohort) => Object.values(cohort.progressByMentee)))
  const openCohort = list.find((cohort) => cohort.id === opened?.id)

  return (
    <div className="county-page">
      {/* The list stays in the page while a cohort is open, so its search and filters are kept. */}
      <div hidden={Boolean(openCohort)}>
        <PageHeader
          title={title}
          description="Create your cohorts, choose their mentees and modules, and plan the training sessions."
          loading={loadedKey !== reloadKey}
          onRefresh={reload}
          action={<Button size="md" renderIcon={Add} onClick={() => setCreating(true)}>Create cohort</Button>}
        />
        <PageStatus error={error} hasData={cohorts !== null} />
        {cohorts && (
          <>
            <StatTiles
              label="Cohort totals"
              stats={[
                { label: 'Cohorts', value: list.length, detail: `${withStatus('Draft')} not started` },
                { label: 'Active', value: withStatus('Active'), detail: `${withStatus('Completed')} completed` },
                { label: 'Mentees', value: list.reduce((total, cohort) => total + (cohort.menteesCount ?? 0), 0), detail: 'Active in your cohorts' },
                { label: 'Average progress', value: progress === null ? '–' : `${progress}%`, detail: 'Across your mentees' },
              ]}
            />
            <RecordTable
              title="Cohorts"
              rows={list}
              rowId={(cohort) => String(cohort.id)}
              searchText={(cohort) => `${cohort.name} ${cohort.facility ?? ''}`}
              filters={[{ key: 'status', all: 'All statuses', value: (cohort) => cohort.status }]}
              empty="No cohorts yet. Create your first one to get started."
              columns={[
                {
                  key: 'name',
                  header: 'Cohort',
                  value: (cohort) => cohort.name,
                  cell: (cohort) => (
                    <div className="county-table__name">
                      <RecordLink onClick={() => setOpened({ id: cohort.id, notice: '' })}>{cohort.name}</RecordLink>
                      {cohort.facility && <span>{cohort.facility}</span>}
                    </div>
                  ),
                },
                { key: 'mentees', header: 'Mentees', value: (cohort) => cohort.menteesCount },
                {
                  key: 'progress',
                  header: 'Progress',
                  value: (cohort) => cohort.progress,
                  cell: (cohort) => <ProgressValue name={cohort.name} value={cohort.progress} />,
                },
                { key: 'start', header: 'Starts', value: (cohort) => cohort.startDate, cell: (cohort) => formatDate(cohort.startDate) },
                {
                  key: 'end',
                  header: 'Ends',
                  value: (cohort) => cohort.endDate,
                  cell: (cohort) => (
                    <div className="county-table__name">
                      {formatDate(cohort.endDate)}
                      {hasPassedEnd(cohort) && <span>Date has passed</span>}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  onPhone: true,
                  value: (cohort) => cohort.status,
                  cell: (cohort) => <StatusTag status={cohort.status.toUpperCase()} />,
                },
              ]}
            />
          </>
        )}
      </div>

      {openCohort && (
        <CohortDetails
          key={openCohort.id}
          cohort={openCohort}
          assignmentId={assignmentId}
          rootTitle={title}
          notice={opened?.notice ?? ''}
          onBack={() => setOpened(null)}
          onChanged={reload}
        />
      )}

      {creating && (
        <CohortForm
          facility={facilityName}
          onClose={() => setCreating(false)}
          onSave={async (values) => {
            const created = await createCohort({ ...values, facilityId, mentorId: user.id }, assignmentId)
            setCreating(false)
            setOpened({ id: created.id, notice: 'The cohort was created.' })
            reload()
          }}
        />
      )}
    </div>
  )
}

export default MyCohortsPage
