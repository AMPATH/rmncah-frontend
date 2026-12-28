import { useState } from 'react'
import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'
import { useSearchParams } from 'react-router'

import { RecordLink } from '../../county-mentor/components/shared/DetailParts'
import { PageHeader, ProgressValue, StatTiles, StatusTag } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import { formatDate } from '../../county-mentor/components/shared/labels'
import LearningPlanDetails from '../components/learning-plan/LearningPlanDetails'
import SessionSchedule from '../components/learning-plan/SessionSchedule'
import { byDate, isComing, isLate } from '../components/learning-plan/sessionTimes'
import MentorPageStatus from '../components/shared/MentorPageStatus'
import { statusKey } from '../components/shared/mentorLabels'
import { useMentorData } from '../hooks/useMentorData'
import { getMentorLearningPlans } from '../services/mentor-learning-plan.service'
import { averageOf } from '../services/progressSummary.ts'
import type { MentorApiLearningPlan } from '../types/mentor.types'

const nextSession = (plan: MentorApiLearningPlan) => plan.sessions.filter(isComing).sort(byDate)[0]

// What each cohort is learning, and when the training sessions are. Changes are made in My Cohorts.
function LearningPlanPage({ title }: { title: string }) {
  const { assignmentId, data, error, loading, reload } = useMentorData(getMentorLearningPlans)
  // The overview page links here with the cohort to open.
  const [searchParams] = useSearchParams()
  const [openId, setOpenId] = useState(searchParams.get('cohort'))

  const plans = data?.plans ?? []
  const openPlan = plans.find((plan) => plan.id === openId)
  const sessions = plans.flatMap((plan) => plan.sessions)
  const late = sessions.filter(isLate).length
  const modules = plans.flatMap((plan) => plan.modules)
  const progress = averageOf(plans.flatMap((plan) => plan.mentees ?? []).map((mentee) => mentee.averageProgress))

  return (
    <div className="county-page">
      {/* The list stays in the page while a plan is open, so its search and filters are kept. */}
      <div hidden={Boolean(openPlan)}>
        <PageHeader
          title={title}
          description="What each cohort is learning, how far they are, and when the training sessions are."
          loading={loading}
          onRefresh={reload}
        />
        <MentorPageStatus assignmentId={assignmentId} error={error} hasData={data !== null} warnings={data?.warnings} />
        {data && (
          <>
            <StatTiles
              label="Learning plan totals"
              stats={[
                {
                  label: 'Active cohorts',
                  value: plans.filter((plan) => plan.status === 'Active').length,
                  detail: `Out of ${plans.length} ${plans.length === 1 ? 'cohort' : 'cohorts'}`,
                },
                { label: 'Modules', value: new Set(modules.map((module) => module.id)).size, detail: 'Given to your cohorts' },
                {
                  label: 'Sessions to come',
                  value: sessions.filter(isComing).length,
                  detail: late === 0 ? 'Planned or in progress' : `${late} past ${late === 1 ? 'session needs' : 'sessions need'} a status`,
                },
                { label: 'Average progress', value: progress === null ? '–' : `${progress}%`, detail: 'Across your mentees' },
              ]}
            />
            <Tabs>
              <TabList aria-label="Learning plans">
                <Tab>Cohort plans</Tab>
                <Tab>All sessions</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <RecordTable
                    title="Cohort plans"
                    rows={plans}
                    rowId={(plan) => plan.id}
                    searchText={(plan) => `${plan.cohortName} ${plan.modules.map((module) => module.title).join(' ')}`}
                    filters={[{ key: 'status', all: 'All statuses', value: (plan) => plan.status ?? '' }]}
                    empty="No cohorts yet. Create one in My Cohorts to plan its learning."
                    columns={[
                      {
                        key: 'cohort',
                        header: 'Cohort',
                        value: (plan) => plan.cohortName,
                        cell: (plan) => (
                          <div className="county-table__name">
                            <RecordLink onClick={() => setOpenId(plan.id)}>{plan.cohortName}</RecordLink>
                            {plan.facility && <span>{plan.facility}</span>}
                          </div>
                        ),
                      },
                      {
                        key: 'modules',
                        header: 'Modules',
                        value: (plan) => plan.modules.length,
                        cell: (plan) => (plan.modulesAvailable ? plan.modules.length : 'Not loaded'),
                      },
                      {
                        key: 'next',
                        header: 'Next session',
                        value: (plan) => nextSession(plan)?.scheduledDate ?? null,
                        cell: (plan) => {
                          const session = nextSession(plan)
                          return session ? (
                            <div className="county-table__name">
                              {formatDate(session.scheduledDate)}
                              <span>{session.title}</span>
                            </div>
                          ) : (
                            <span className="county-page__muted">None planned</span>
                          )
                        },
                      },
                      {
                        key: 'progress',
                        header: 'Average progress',
                        value: (plan) => plan.averageMenteeProgress ?? null,
                        cell: (plan) => <ProgressValue name={plan.cohortName} value={plan.averageMenteeProgress ?? null} />,
                      },
                      {
                        key: 'status',
                        header: 'Status',
                        onPhone: true,
                        value: (plan) => plan.status,
                        cell: (plan) => <StatusTag status={statusKey(plan.status)} />,
                      },
                    ]}
                  />
                </TabPanel>
                <TabPanel>
                  <SessionSchedule sessions={sessions} withCohort />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>

      {openPlan && <LearningPlanDetails key={openPlan.id} plan={openPlan} rootTitle={title} onBack={() => setOpenId(null)} />}
    </div>
  )
}

export default LearningPlanPage
