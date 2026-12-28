import { useEffect, useState } from 'react'
import { InlineNotification, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import FeedbackChallengesReport from '../../../components/workflow/FeedbackChallengesReport'
import ReportDownloads from '../../../components/workflow/ReportDownloads'
import { formatDate, formatLabel } from '../components/shared/labels'
import { PageHeader, PageStatus, ProgressValue, StatTiles, StatusTag } from '../components/shared/PageParts'
import RecordTable from '../components/shared/RecordTable'
import type { Column } from '../components/shared/RecordTable'
import { countyCohortsApi } from '../services/county-cohorts.api'
import { countyFacilitiesApi } from '../services/county-facilities.api'
import { countyMenteesApi } from '../services/county-mentees.api'
import { countyMentorsApi } from '../services/county-mentors.api'
import { findCountyAssignmentId } from '../services/mentor-account.api'

// This page shows the backend's own report, so its numbers match the PDF and Excel files.
async function loadReports(assignmentId: string) {
  const [summary, mentors, mentees, facilities] = await Promise.all([
    countyCohortsApi.getSummary(assignmentId),
    countyMentorsApi.getMentors(assignmentId),
    countyMenteesApi.getMentees(assignmentId),
    countyFacilitiesApi.getFacilities(assignmentId),
  ])
  return {
    generatedAt: summary.generatedAt,
    summary: summary.summary,
    mentors: mentors.mentors,
    mentees: mentees.mentees,
    facilities: facilities.facilities,
  }
}

type Reports = Awaited<ReturnType<typeof loadReports>>

interface Counts {
  totalAssessmentAttempts: number
  passedAttempts: number
}

const passedColumn = <Row,>(counts: (row: Row) => Counts): Column<Row> => ({
  key: 'passed',
  header: 'Assessments passed',
  value: (row) => counts(row).passedAttempts,
  cell: (row) => `${counts(row).passedAttempts} of ${counts(row).totalAssessmentAttempts}`,
})

function SummaryReport({ summary }: { summary: Reports['summary'] }) {
  return (
    <>
      <StatTiles
        label="County summary"
        stats={[
          { label: 'Mentors', value: summary.totalMentors, detail: 'With a cohort' },
          { label: 'Mentees', value: summary.totalMentees, detail: `${summary.activeMentees} active, ${summary.completedMentees} completed` },
          { label: 'Cohorts', value: summary.totalCohorts, detail: `${summary.activeCohorts} active, ${summary.completedCohorts} completed` },
          { label: 'Facilities', value: summary.totalFacilities, detail: 'With a cohort' },
        ]}
      />
      <StatTiles
        label="Learning summary"
        stats={[
          { label: 'Average progress', value: `${Math.round(summary.averageProgressPercentage)}%`, detail: 'Across all modules' },
          { label: 'Modules completed', value: summary.completedModules, detail: `${summary.inProgressModules} in progress, ${summary.notStartedModules} not started` },
          { label: 'Assessments passed', value: summary.passedAttempts, detail: `Out of ${summary.totalAssessmentAttempts} attempts` },
          { label: 'Assessments failed', value: summary.failedAttempts, detail: `Out of ${summary.totalAssessmentAttempts} attempts` },
        ]}
      />
    </>
  )
}

function ReportsPage({ title }: { title: string }) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findCountyAssignmentId(user)
  const permissions = user?.places?.find((place) => place.organizationAssignmentId === assignmentId)?.permissions ?? []
  const canRead = permissions.includes('emonc.reports.read')
  const canExport = permissions.includes('emonc.reports.export')

  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; reports: Reports | null; error: string } | null>(null)
  const requestKey = `${assignmentId}:${reloadKey}`

  useEffect(() => {
    if (!assignmentId || !canRead) return
    let cancelled = false
    loadReports(assignmentId)
      .then((reports) => {
        if (!cancelled) setLoaded({ key: requestKey, reports, error: '' })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Please try again.'
        setLoaded((previous) => ({ key: requestKey, reports: previous?.reports ?? null, error: message }))
      })
    return () => {
      cancelled = true
    }
  }, [assignmentId, canRead, requestKey])

  const reports = loaded?.reports ?? null

  if (assignmentId && !canRead) {
    return (
      <div className="county-page">
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="You cannot see reports"
          subtitle="Your role does not have permission to read county reports. Ask the system administrator to add it."
        />
      </div>
    )
  }

  return (
    <div className="county-page">
      <PageHeader
        title={title}
        description={
          reports
            ? `County report made on ${formatDate(reports.generatedAt)}. The downloads have the same numbers.`
            : 'How mentorship is going in the county.'
        }
        loading={Boolean(assignmentId) && loaded?.key !== requestKey}
        onRefresh={() => setReloadKey((key) => key + 1)}
        action={
          canExport && (
            <ReportDownloads
              assignmentId={assignmentId}
              fileName="emonc-county-report"
              paths={{ pdf: '/emonc/reports/county/pdf', xlsx: '/emonc/reports/county/export' }}
            />
          )
        }
      />
      <PageStatus assignmentId={assignmentId} error={loaded?.error ?? ''} hasData={reports !== null} />

      {assignmentId && (
        <Tabs>
          <TabList aria-label="County reports">
            <Tab>Summary</Tab>
            <Tab>Mentors</Tab>
            <Tab>Mentees</Tab>
            <Tab>Facilities</Tab>
            <Tab>Feedback and challenges</Tab>
          </TabList>
          <TabPanels>
            <TabPanel>{reports && <SummaryReport summary={reports.summary} />}</TabPanel>
            <TabPanel>
              {reports && (
                <RecordTable
                  title="Mentor report"
                  rows={reports.mentors}
                  rowId={(item) => item.mentor.id}
                  searchText={(item) => `${item.mentor.firstName} ${item.mentor.lastName} ${item.mentor.email}`}
                  empty="No mentor has a cohort yet."
                  columns={[
                    { key: 'name', header: 'Mentor', value: (item) => `${item.mentor.firstName} ${item.mentor.lastName}`.trim() },
                    { key: 'cohorts', header: 'Cohorts', value: (item) => item.totalCohorts },
                    { key: 'active', header: 'Active cohorts', value: (item) => item.activeCohorts },
                    { key: 'mentees', header: 'Mentees', onPhone: true, value: (item) => item.totalMentees },
                    { key: 'completed', header: 'Mentees completed', value: (item) => item.completedMentees },
                    passedColumn((item: Reports['mentors'][number]) => item),
                  ]}
                />
              )}
            </TabPanel>
            <TabPanel>
              {reports && (
                <RecordTable
                  title="Mentee report"
                  description="One line for each cohort a mentee has been in."
                  rows={reports.mentees}
                  rowId={(item) => item.membership.id}
                  searchText={(item) => `${item.fullName} ${item.email} ${item.cohort.name} ${item.facility?.name ?? ''}`}
                  empty="No mentee is in a cohort yet."
                  filters={[
                    { key: 'facility', all: 'All facilities', value: (item) => item.facility?.name ?? '' },
                    { key: 'cohort', all: 'All cohorts', value: (item) => item.cohort.name },
                  ]}
                  columns={[
                    { key: 'name', header: 'Mentee', value: (item) => item.fullName },
                    { key: 'cohort', header: 'Cohort', value: (item) => item.cohort.name },
                    { key: 'facility', header: 'Facility', value: (item) => item.facility?.name ?? null },
                    {
                      key: 'modules',
                      header: 'Modules done',
                      value: (item) => item.summary.completedModules,
                      cell: (item) => `${item.summary.completedModules} of ${item.summary.totalModules}`,
                    },
                    {
                      key: 'progress',
                      header: 'Progress',
                      onPhone: true,
                      value: (item) => item.summary.averageProgressPercentage,
                      cell: (item) => <ProgressValue name={item.fullName} value={Math.round(item.summary.averageProgressPercentage)} />,
                    },
                    passedColumn((item: Reports['mentees'][number]) => item.summary),
                    {
                      key: 'status',
                      header: 'Status',
                      value: (item) => formatLabel(item.membership.status),
                      cell: (item) => <StatusTag status={item.membership.status} />,
                    },
                  ]}
                />
              )}
            </TabPanel>
            <TabPanel>
              {reports && (
                <RecordTable
                  title="Facility report"
                  rows={reports.facilities}
                  rowId={(item) => item.facility.id}
                  searchText={(item) => `${item.facility.name} ${item.facility.mflCode ?? ''}`}
                  empty="No facility has a cohort yet."
                  columns={[
                    { key: 'name', header: 'Facility', value: (item) => item.facility.name },
                    { key: 'mfl', header: 'MFL code', value: (item) => item.facility.mflCode, cell: (item) => item.facility.mflCode ?? '–' },
                    { key: 'cohorts', header: 'Cohorts', value: (item) => item.totalCohorts },
                    { key: 'mentees', header: 'Mentees', value: (item) => item.totalMentees },
                    {
                      key: 'progress',
                      header: 'Progress',
                      onPhone: true,
                      value: (item) => item.averageProgressPercentage,
                      cell: (item) => <ProgressValue name={item.facility.name} value={Math.round(item.averageProgressPercentage)} />,
                    },
                    passedColumn((item: Reports['facilities'][number]) => item),
                  ]}
                />
              )}
            </TabPanel>
            <TabPanel>
              <FeedbackChallengesReport assignmentId={assignmentId} canExport={canExport} />
            </TabPanel>
          </TabPanels>
        </Tabs>
      )}
    </div>
  )
}

export default ReportsPage
