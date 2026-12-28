import { Button, InlineNotification, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'
import { ArrowRight } from '@carbon/icons-react'
import { Link, useNavigate } from 'react-router'

import type { MentorApiLearningPlan } from '../../types/mentor.types'
import { DetailHeader, Facts, Trail } from '../../../county-mentor/components/shared/DetailParts'
import { ProgressValue, StatusTag } from '../../../county-mentor/components/shared/PageParts'
import RecordTable from '../../../county-mentor/components/shared/RecordTable'
import { formatDate } from '../../../county-mentor/components/shared/labels'
import { menteeAddress, statusKey } from '../shared/mentorLabels'
import SessionSchedule from './SessionSchedule'

interface LearningPlanDetailsProps {
  plan: MentorApiLearningPlan
  rootTitle: string
  onBack: () => void
}

function Missing({ what }: { what: string }) {
  return <InlineNotification kind="warning" lowContrast hideCloseButton title={`${what} could not be loaded`} subtitle="Refresh the page to try again." />
}

function LearningPlanDetails({ plan, rootTitle, onBack }: LearningPlanDetailsProps) {
  const navigate = useNavigate()
  const withoutRecords = plan.mentees ? Math.max(0, (plan.menteesCount ?? 0) - plan.mentees.length) : 0

  return (
    <div>
      <Trail steps={[{ label: rootTitle, onClick: onBack }, { label: plan.cohortName, onClick: () => {} }]} />
      <DetailHeader
        title={plan.cohortName}
        subtitle={plan.description ?? undefined}
        tag={<StatusTag status={statusKey(plan.status)} />}
        action={
          <Button
            size="md"
            kind="tertiary"
            renderIcon={ArrowRight}
            onClick={() => navigate(`/emonc/mentor/cohorts?cohort=${encodeURIComponent(plan.cohortId)}`)}
          >
            Change plan in My Cohorts
          </Button>
        }
      />
      <Facts
        facts={[
          ['Facility', plan.facility],
          ['Active mentees', plan.menteesCount === null || plan.menteesCount === undefined ? '' : String(plan.menteesCount)],
          ['Average progress', typeof plan.averageMenteeProgress === 'number' ? `${plan.averageMenteeProgress}%` : ''],
          ['Start date', formatDate(plan.startDate)],
          ['Expected end date', formatDate(plan.endDate)],
        ]}
      />
      <Tabs>
        <TabList aria-label="Parts of the learning plan">
          <Tab>Modules</Tab>
          <Tab>Sessions</Tab>
          <Tab>Mentees</Tab>
        </TabList>
        <TabPanels>
          <TabPanel>
            {!plan.modulesAvailable && <Missing what="Some modules" />}
            <RecordTable
              title="Modules"
              rows={plan.modules}
              rowId={(module) => module.id}
              empty="No modules given to this cohort yet. Give them in My Cohorts."
              columns={[
                {
                  key: 'title',
                  header: 'Module',
                  value: (module) => module.title,
                  cell: (module) => (
                    <div className="county-table__name">
                      {module.title}
                      {module.description && <span>{module.description}</span>}
                    </div>
                  ),
                },
                { key: 'sections', header: 'Sections', value: (module) => module.sectionsCount },
                {
                  key: 'finished',
                  header: 'Mentees finished',
                  onPhone: true,
                  value: (module) => module.progress?.completedMentees ?? null,
                  cell: (module) =>
                    module.progress ? `${module.progress.completedMentees} of ${module.progress.trackedMentees}` : 'Not recorded',
                },
                {
                  key: 'progress',
                  header: 'Average progress',
                  value: (module) => module.progress?.averageProgress ?? null,
                  cell: (module) => <ProgressValue name={module.title} value={module.progress?.averageProgress ?? null} />,
                },
              ]}
            />
          </TabPanel>
          <TabPanel>
            {!plan.sessionsAvailable && <Missing what="Some sessions" />}
            <SessionSchedule sessions={plan.sessions} />
          </TabPanel>
          <TabPanel>
            {plan.mentees ? (
              <>
                <RecordTable
                  title="Mentees"
                  rows={plan.mentees}
                  rowId={(mentee) => mentee.id}
                  empty="No progress yet. It shows once the cohort has active mentees and modules."
                  columns={[
                    {
                      key: 'name',
                      header: 'Mentee',
                      value: (mentee) => mentee.name,
                      cell: (mentee) => <Link className="cds--link" to={menteeAddress(mentee.id)}>{mentee.name}</Link>,
                    },
                    {
                      key: 'modules',
                      header: 'Modules completed',
                      value: (mentee) => mentee.completedModules,
                      cell: (mentee) => `${mentee.completedModules} of ${mentee.totalModules}`,
                    },
                    {
                      key: 'progress',
                      header: 'Average progress',
                      value: (mentee) => mentee.averageProgress,
                      cell: (mentee) => <ProgressValue name={mentee.name} value={mentee.averageProgress} />,
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      onPhone: true,
                      value: (mentee) => mentee.status,
                      cell: (mentee) => <StatusTag status={statusKey(mentee.status)} />,
                    },
                  ]}
                />
                {plan.mentees.length > 0 && withoutRecords > 0 && (
                  <p className="county-page__note">
                    {withoutRecords === 1 ? '1 active mentee has' : `${withoutRecords} active mentees have`} no progress record yet.
                  </p>
                )}
              </>
            ) : (
              <Missing what="Mentee progress" />
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  )
}

export default LearningPlanDetails
