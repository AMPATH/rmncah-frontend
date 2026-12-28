import { useMemo, useState } from 'react'
import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'
import { Link } from 'react-router'

import { RecordLink } from '../../county-mentor/components/shared/DetailParts'
import { PageHeader, ProgressValue, StatTiles, StatusTag } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import { formatDate, formatLabel } from '../../county-mentor/components/shared/labels'
import AssessmentResultDetails from '../components/assessments/AssessmentResultDetails'
import MentorPageStatus from '../components/shared/MentorPageStatus'
import { assessmentType, menteeAddress, statusKey } from '../components/shared/mentorLabels'
import { useMentorData } from '../hooks/useMentorData'
import { scoreOf, toAssessmentResults } from '../services/assessmentResults'
import { getMentorMenteeDirectory } from '../services/mentor-mentee-directory.service'

// The quizzes and exams of the Mentor's active mentees. The system marks them, so this page is for follow-up.
function AssessmentsPage({ title }: { title: string }) {
  const { assignmentId, data, error, loading, reload } = useMentorData(getMentorMenteeDirectory)
  const [openId, setOpenId] = useState<string | null>(null)

  const results = useMemo(() => toAssessmentResults(data?.mentees ?? []), [data])
  const modules = useMemo(
    () =>
      (data?.mentees ?? []).flatMap((mentee) =>
        mentee.modules.map((module) => ({ ...module, menteeId: mentee.id, menteeName: mentee.name })),
      ),
    [data],
  )

  const openResult = results.find((result) => result.id === openId)
  const withStatus = (status: string) => results.filter((result) => result.status === status)
  const failed = withStatus('FAILED')
  const failedMentees = new Set(failed.map((result) => result.menteeId)).size
  const mentees = data?.mentees ?? []
  const taken = new Set(results.map((result) => result.menteeId))
  // Mentees whose progress could not be loaded are not counted as "none taken".
  const noneTaken = mentees.filter((mentee) => mentee.progressAvailable && !taken.has(mentee.id)).length

  return (
    <div className="county-page">
      {/* The list stays in the page while a result is open, so its search and filters are kept. */}
      <div hidden={Boolean(openResult)}>
        <PageHeader
          title={title}
          description="Quiz and exam results of your mentees. The system marks them, so you can see who needs help."
          loading={loading}
          onRefresh={reload}
        />
        <MentorPageStatus assignmentId={assignmentId} error={error} hasData={data !== null} warnings={data?.warnings} />
        {data && (
          <>
            <StatTiles
              label="Assessment totals"
              stats={[
                {
                  label: 'Not passed yet',
                  value: failed.length,
                  detail: failedMentees === 1 ? '1 mentee needs help' : `${failedMentees} mentees need help`,
                },
                { label: 'Passed', value: withStatus('PASSED').length, detail: `Out of ${results.length} taken` },
                { label: 'Not finished', value: withStatus('IN_PROGRESS').length, detail: 'Started, not handed in' },
                { label: 'None taken', value: noneTaken, detail: `Out of ${mentees.length} ${mentees.length === 1 ? 'mentee' : 'mentees'}` },
              ]}
            />
            <Tabs>
              <TabList aria-label="Mentee assessments">
                <Tab>Results</Tab>
                <Tab>Module progress</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <RecordTable
                    title="Results"
                    rows={results}
                    rowId={(result) => result.id}
                    searchText={(result) => `${result.menteeName} ${result.title} ${result.moduleTitle}`}
                    filters={[
                      { key: 'cohort', all: 'All cohorts', value: (result) => result.cohortName },
                      { key: 'type', all: 'Quizzes and exams', value: (result) => assessmentType(result.type) },
                      { key: 'status', all: 'All results', value: (result) => formatLabel(result.status) },
                    ]}
                    empty="No quizzes or exams taken yet."
                    columns={[
                      {
                        key: 'assessment',
                        header: 'Assessment',
                        value: (result) => result.title,
                        cell: (result) => (
                          <div className="county-table__name">
                            <RecordLink onClick={() => setOpenId(result.id)}>{result.title}</RecordLink>
                            <span>{result.menteeName}</span>
                          </div>
                        ),
                      },
                      { key: 'module', header: 'Module', value: (result) => result.moduleTitle },
                      { key: 'attempts', header: 'Attempts', value: (result) => result.attempts.length },
                      {
                        key: 'score',
                        header: 'Latest score',
                        value: (result) => scoreOf(result.attempts[0]),
                        cell: ({ attempts: [latest] }) => (
                          <div className="county-table__name">
                            {scoreOf(latest) === null ? '–' : `${scoreOf(latest)}%`}
                            {latest.passMark !== null && <span>Pass mark {latest.passMark}%</span>}
                          </div>
                        ),
                      },
                      {
                        key: 'submitted',
                        header: 'Handed in',
                        value: (result) => result.attempts[0].submittedAt,
                        cell: ({ attempts: [latest] }) => (latest.submittedAt ? formatDate(latest.submittedAt) : 'Not yet'),
                      },
                      { key: 'status', header: 'Result', onPhone: true, value: (result) => result.status, cell: (result) => <StatusTag status={result.status} /> },
                    ]}
                  />
                </TabPanel>
                <TabPanel>
                  <RecordTable
                    title="Module progress"
                    rows={modules}
                    rowId={(module) => module.id}
                    searchText={(module) => `${module.menteeName} ${module.title}`}
                    filters={[
                      { key: 'cohort', all: 'All cohorts', value: (module) => module.cohortName },
                      { key: 'module', all: 'All modules', value: (module) => module.title },
                      { key: 'status', all: 'All statuses', value: (module) => module.status ?? '' },
                    ]}
                    empty="No progress yet. It shows once your mentees have modules."
                    columns={[
                      {
                        key: 'mentee',
                        header: 'Mentee',
                        value: (module) => module.menteeName,
                        cell: (module) => (
                          <div className="county-table__name">
                            <Link className="cds--link" to={menteeAddress(module.menteeId)}>{module.menteeName}</Link>
                            <span>{module.title}</span>
                          </div>
                        ),
                      },
                      { key: 'cohort', header: 'Cohort', value: (module) => module.cohortName },
                      {
                        key: 'progress',
                        header: 'Progress',
                        value: (module) => module.progressPercentage,
                        cell: (module) => <ProgressValue name={`${module.menteeName} in ${module.title}`} value={module.progressPercentage} />,
                      },
                      { key: 'started', header: 'Started', value: (module) => module.startedAt, cell: (module) => (module.startedAt ? formatDate(module.startedAt) : '–') },
                      { key: 'completed', header: 'Completed', value: (module) => module.completedAt, cell: (module) => (module.completedAt ? formatDate(module.completedAt) : '–') },
                      { key: 'status', header: 'Status', onPhone: true, value: (module) => module.status, cell: (module) => <StatusTag status={statusKey(module.status)} /> },
                    ]}
                  />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>

      {openResult && (
        <AssessmentResultDetails key={openResult.id} result={openResult} rootTitle={title} onBack={() => setOpenId(null)} />
      )}
    </div>
  )
}

export default AssessmentsPage
