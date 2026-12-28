import { useCallback, useEffect, useMemo, useState } from 'react'
import { InlineNotification, SkeletonText, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'
import { Link } from 'react-router'

import ReportDownloads from '../../../../components/workflow/ReportDownloads'
import { DetailHeader, Facts, Trail } from '../../../county-mentor/components/shared/DetailParts'
import { ProgressValue, StatTiles, StatusTag } from '../../../county-mentor/components/shared/PageParts'
import RecordTable from '../../../county-mentor/components/shared/RecordTable'
import { formatDate, formatLabel } from '../../../county-mentor/components/shared/labels'
import { scoreOf } from '../../services/assessmentResults'
import { attemptRows, currentMentees, menteeProgress, moduleRows } from '../../services/cohortReportNumbers'
import { getMentorCohortReport } from '../../services/mentor-cohort-report.service'
import type { MentorCohortReport } from '../../services/mentor-cohort-report.service'
import { averageOf, toPercent } from '../../services/progressSummary.ts'
import { assessmentType, menteeAddress } from '../shared/mentorLabels'

interface CohortReportDetailsProps {
  cohortId: string
  cohortName: string
  assignmentId: string
  canExport: boolean
  rootTitle: string
  onBack: () => void
}

function ReportContent({ report }: { report: MentorCohortReport }) {
  const { cohort, facility, summary } = report
  const mentees = useMemo(() => currentMentees(report), [report])
  const modules = useMemo(() => moduleRows(report), [report])
  const attempts = useMemo(() => attemptRows(report), [report])
  const progress = averageOf(mentees.flatMap((mentee) => mentee.modules).map((module) => toPercent(module.progressPercentage)))
  const left = summary.removedMentees + summary.transferredMentees

  return (
    <>
      <StatTiles
        label="Cohort totals"
        stats={[
          { label: 'Active mentees', value: summary.activeMentees, detail: `${summary.pausedMentees} paused, ${left} left` },
          { label: 'Average progress', value: progress === null ? '–' : `${progress}%`, detail: 'Across all modules' },
          {
            label: 'Modules completed',
            value: summary.completedModules,
            detail: `${summary.inProgressModules} in progress, ${summary.notStartedModules} not started`,
          },
          { label: 'Assessments passed', value: summary.passedAttempts, detail: `Out of ${summary.totalAssessmentAttempts} attempts` },
        ]}
      />
      <Facts
        facts={[
          ['Facility', facility?.name],
          ['MFL code', facility?.mflCode],
          ['Facility level', facility?.level && formatLabel(facility.level)],
          ['Start date', formatDate(cohort.startDate)],
          ['Expected end date', formatDate(cohort.endDate)],
          ['Report made on', formatDate(report.generatedAt)],
        ]}
      />
      <Tabs>
        <TabList aria-label="Parts of the report">
          <Tab>Mentees</Tab>
          <Tab>Modules</Tab>
          <Tab>Assessments</Tab>
        </TabList>
        <TabPanels>
          <TabPanel>
            <RecordTable
              title="Mentees"
              rows={mentees}
              rowId={(mentee) => mentee.id}
              searchText={(mentee) => `${mentee.fullName} ${mentee.email}`}
              filters={[{ key: 'status', all: 'All statuses', value: (mentee) => formatLabel(mentee.membership.status) }]}
              empty="No mentees in this cohort yet."
              columns={[
                {
                  key: 'name',
                  header: 'Mentee',
                  value: (mentee) => mentee.fullName,
                  cell: (mentee) => (
                    <div className="county-table__name">
                      {/* The Mentees page lists active mentees only. */}
                      {mentee.membership.status === 'ACTIVE' ? (
                        <Link className="cds--link" to={menteeAddress(mentee.id)}>{mentee.fullName}</Link>
                      ) : (
                        mentee.fullName
                      )}
                      <span>{mentee.email}</span>
                    </div>
                  ),
                },
                {
                  key: 'modules',
                  header: 'Modules completed',
                  value: (mentee) => mentee.summary.completedModules,
                  cell: ({ summary: own }) => `${own.completedModules} of ${own.totalModules}`,
                },
                {
                  key: 'passed',
                  header: 'Assessments passed',
                  value: (mentee) => mentee.summary.passedAttempts,
                  cell: ({ summary: own }) => `${own.passedAttempts} of ${own.totalAssessmentAttempts}`,
                },
                {
                  key: 'progress',
                  header: 'Average progress',
                  value: menteeProgress,
                  cell: (mentee) => <ProgressValue name={mentee.fullName} value={menteeProgress(mentee)} />,
                },
                {
                  key: 'status',
                  header: 'Status',
                  onPhone: true,
                  value: (mentee) => mentee.membership.status,
                  cell: (mentee) => <StatusTag status={mentee.membership.status} />,
                },
              ]}
            />
          </TabPanel>
          <TabPanel>
            <RecordTable
              title="Modules"
              rows={modules}
              rowId={(module) => module.id}
              empty="No modules given to this cohort yet."
              columns={[
                { key: 'title', header: 'Module', value: (module) => module.title },
                { key: 'given', header: 'Given on', value: (module) => module.assignedAt, cell: (module) => formatDate(module.assignedAt) },
                {
                  key: 'completed',
                  header: 'Mentees finished',
                  onPhone: true,
                  value: (module) => module.completed,
                  cell: (module) => `${module.completed} of ${module.mentees}`,
                },
                {
                  key: 'progress',
                  header: 'Average progress',
                  value: (module) => module.progress,
                  cell: (module) => <ProgressValue name={module.title} value={module.progress} />,
                },
              ]}
            />
          </TabPanel>
          <TabPanel>
            <RecordTable
              title="Assessments"
              rows={attempts}
              rowId={(attempt) => attempt.id}
              searchText={(attempt) => `${attempt.menteeName} ${attempt.title} ${attempt.moduleTitle}`}
              filters={[
                { key: 'module', all: 'All modules', value: (attempt) => attempt.moduleTitle },
                { key: 'type', all: 'Quizzes and exams', value: (attempt) => assessmentType(attempt.type) },
                { key: 'status', all: 'All results', value: (attempt) => formatLabel(attempt.status) },
              ]}
              empty="No quizzes or exams taken yet."
              columns={[
                {
                  key: 'mentee',
                  header: 'Mentee',
                  value: (attempt) => attempt.menteeName,
                  cell: (attempt) => (
                    <div className="county-table__name">
                      {attempt.menteeName}
                      <span>{attempt.title}</span>
                    </div>
                  ),
                },
                { key: 'module', header: 'Module', value: (attempt) => attempt.moduleTitle },
                { key: 'attempt', header: 'Attempt', value: (attempt) => attempt.attemptNumber },
                {
                  key: 'score',
                  header: 'Score',
                  value: scoreOf,
                  cell: (attempt) => (scoreOf(attempt) === null ? '–' : `${scoreOf(attempt)}%`),
                },
                {
                  key: 'submitted',
                  header: 'Handed in',
                  value: (attempt) => attempt.submittedAt,
                  cell: (attempt) => (attempt.submittedAt ? formatDate(attempt.submittedAt) : 'Not yet'),
                },
                { key: 'status', header: 'Result', onPhone: true, value: (attempt) => attempt.status, cell: (attempt) => <StatusTag status={attempt.status} /> },
              ]}
            />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </>
  )
}

function CohortReportDetails({ cohortId, cohortName, assignmentId, canExport, rootTitle, onBack }: CohortReportDetailsProps) {
  const [report, setReport] = useState<MentorCohortReport | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => getMentorCohortReport(cohortId, assignmentId), [cohortId, assignmentId])

  useEffect(() => {
    let cancelled = false
    load()
      .then((loaded) => {
        if (!cancelled) setReport(loaded)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Please try again.')
      })
    return () => {
      cancelled = true
    }
  }, [load])

  const path = `/emonc/reports/mentor/cohorts/${encodeURIComponent(cohortId)}`

  return (
    <div>
      <Trail steps={[{ label: rootTitle, onClick: onBack }, { label: cohortName, onClick: () => {} }]} />
      <DetailHeader
        title={cohortName}
        subtitle={report?.cohort.description ?? undefined}
        tag={report && <StatusTag status={report.cohort.status} />}
        action={
          canExport && (
            <ReportDownloads
              assignmentId={assignmentId}
              fileName="emonc-cohort-report"
              paths={{ pdf: `${path}/pdf`, xlsx: `${path}/export` }}
            />
          )
        }
      />
      {error ? (
        <InlineNotification kind="error" lowContrast hideCloseButton title="The report could not be loaded" subtitle={error} />
      ) : report ? (
        <ReportContent report={report} />
      ) : (
        <SkeletonText paragraph lineCount={8} />
      )}
    </div>
  )
}

export default CohortReportDetails
