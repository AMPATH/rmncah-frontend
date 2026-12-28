import { useState } from 'react'

import ReportDownloads from '../../../components/workflow/ReportDownloads'
import { RecordLink } from '../../county-mentor/components/shared/DetailParts'
import { PageHeader, ProgressValue, StatTiles, StatusTag } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import { formatDate, formatLabel } from '../../county-mentor/components/shared/labels'
import CohortReportDetails from '../components/reports/CohortReportDetails'
import MentorPageStatus from '../components/shared/MentorPageStatus'
import { useMentorData } from '../hooks/useMentorData'
import { getMentorCohortReports } from '../services/mentor-cohort-report.service'
import { getMyCohortsWithProgress } from '../services/mentor-cohort.service'

// The averages in the backend report are 100 times too high, so progress comes from the progress records.
async function loadReports(assignmentId: string) {
  const [response, cohorts] = await Promise.all([
    getMentorCohortReports(assignmentId),
    getMyCohortsWithProgress(assignmentId).catch(() => []),
  ])
  const progress = new Map(cohorts.map((cohort) => [cohort.id, cohort.progress]))
  return {
    ...response,
    cohorts: response.cohorts.map((item) => ({ ...item, progress: progress.get(item.cohort.id) ?? null })),
  }
}

// Reports of the Mentor's cohorts, to read here or to download.
function CohortSubmissionsPage({ title }: { title: string }) {
  const { assignmentId, permissions, data, error, loading, reload } = useMentorData(loadReports)
  const canExport = permissions.includes('emonc.reports.export')
  const [openId, setOpenId] = useState<string | null>(null)

  const open = data?.cohorts.find((item) => item.cohort.id === openId)

  return (
    <div className="county-page">
      {/* The list stays in the page while a report is open, so its search and filters are kept. */}
      <div hidden={Boolean(open)}>
        <PageHeader
          title={title}
          description={
            data ? `Results of your cohorts on ${formatDate(data.generatedAt)}.` : 'Results of your cohorts.'
          }
          loading={loading}
          onRefresh={reload}
          action={
            canExport && (
              <ReportDownloads
                assignmentId={assignmentId}
                fileName="emonc-cohort-reports"
                paths={{ pdf: '/emonc/reports/mentor/cohorts/pdf', xlsx: '/emonc/reports/mentor/cohorts/export' }}
              />
            )
          }
        />
        <MentorPageStatus assignmentId={assignmentId} error={error} hasData={data !== null} />
        {data && (
          <>
            <StatTiles
              label="Report totals"
              stats={[
                {
                  label: 'Cohorts',
                  value: data.summary.totalCohorts,
                  detail: `${data.summary.activeCohorts} active, ${data.summary.completedCohorts} completed`,
                },
                { label: 'Mentees', value: data.summary.totalMentees, detail: 'Including those who left' },
                { label: 'Modules completed', value: data.summary.completedModules, detail: 'By all mentees together' },
                { label: 'Assessments passed', value: data.summary.passedAttempts, detail: `Out of ${data.summary.totalAssessmentAttempts} attempts` },
              ]}
            />
            <RecordTable
              title="Cohort reports"
              rows={data.cohorts}
              rowId={(item) => item.cohort.id}
              searchText={(item) => item.cohort.name}
              filters={[{ key: 'status', all: 'All statuses', value: (item) => formatLabel(item.cohort.status) }]}
              empty="No reports yet. Each cohort you create gets a report."
              columns={[
                {
                  key: 'name',
                  header: 'Cohort',
                  value: (item) => item.cohort.name,
                  cell: (item) => <RecordLink onClick={() => setOpenId(item.cohort.id)}>{item.cohort.name}</RecordLink>,
                },
                { key: 'mentees', header: 'Active mentees', value: (item) => item.summary.activeMentees },
                {
                  key: 'modules',
                  header: 'Modules completed',
                  value: (item) => item.summary.completedModules,
                  cell: ({ summary }) => `${summary.completedModules} of ${summary.totalProgressRecords}`,
                },
                {
                  key: 'passed',
                  header: 'Assessments passed',
                  value: (item) => item.summary.passedAttempts,
                  cell: ({ summary }) => `${summary.passedAttempts} of ${summary.totalAssessmentAttempts}`,
                },
                {
                  key: 'progress',
                  header: 'Average progress',
                  value: (item) => item.progress,
                  cell: (item) => <ProgressValue name={item.cohort.name} value={item.progress} />,
                },
                {
                  key: 'status',
                  header: 'Status',
                  onPhone: true,
                  value: (item) => item.cohort.status,
                  cell: (item) => <StatusTag status={item.cohort.status} />,
                },
              ]}
            />
          </>
        )}
      </div>

      {open && assignmentId && (
        <CohortReportDetails
          key={open.cohort.id}
          cohortId={open.cohort.id}
          cohortName={open.cohort.name}
          assignmentId={assignmentId}
          canExport={canExport}
          rootTitle={title}
          onBack={() => setOpenId(null)}
        />
      )}
    </div>
  )
}

export default CohortSubmissionsPage
