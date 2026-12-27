import { Button, Tab, TabList, TabPanel, TabPanels, Tabs, Tag } from '@carbon/react'

import type { MentorApiLearningPlan } from '../../types/mentor.types.ts'

import { ProgressCell } from '../progress/ProgressCell'
import LearningPlanMentees from './LearningPlanMentees'
import LearningPlanModuleList from './LearningPlanModuleList'
import LearningPlanSessions from './LearningPlanSessions'

interface LearningPlanCardProps {
  plan: MentorApiLearningPlan
  expanded: boolean
  onToggle: () => void
}

function getPlanTagType(
  status: MentorApiLearningPlan['status'],
): 'gray' | 'blue' | 'green' | 'red' {
  switch (status) {
    case 'Active':
      return 'blue'
    case 'Completed':
      return 'green'
    case 'Cancelled':
      return 'red'
    default:
      return 'gray'
  }
}

function formatDate(value: string | null): string {
  if (!value) return 'Unavailable'

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) return 'Unavailable'

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function LearningPlanCard({
  plan,
  expanded,
  onToggle,
}: LearningPlanCardProps) {
  return (
    <article className="learning-plan-card">
      <div className="learning-plan-card__main">
        <div className="learning-plan-card__heading">
          <div>
            <div className="learning-plan-card__title-row">
              <h3>{plan.title}</h3>
              <Tag type={getPlanTagType(plan.status)}>
                {plan.status ?? 'Status unavailable'}
              </Tag>
            </div>

            {plan.description && <p>{plan.description}</p>}
          </div>
        </div>

        <div className="learning-plan-card__meta">
          <span>
            <strong>Cohort:</strong> {plan.cohortName}
          </span>

          <span>
            <strong>Facility:</strong> {plan.facility ?? 'Unavailable'}
          </span>

          <span>
            <strong>Period:</strong>{' '}
            {formatDate(plan.startDate)} – {formatDate(plan.endDate)}
          </span>

          <span>
            <strong>Active mentees:</strong>{' '}
            {plan.menteesCount ?? 'Unavailable'}
          </span>
        </div>

        <div className="learning-plan-card__progress">
          <span>Average progress of active mentees</span>
          <ProgressCell
            value={plan.averageMenteeProgress}
            label={`Average progress of active mentees in ${plan.cohortName}`}
            emptyText={plan.mentees ? 'No progress recorded yet' : 'Unavailable'}
          />
        </div>

        <div className="learning-plan-card__footer">
          <span>
            {plan.modulesAvailable
              ? `${plan.modules.length} assigned modules`
              : 'Assigned modules unavailable'}
            {' · '}
            {plan.sessionsAvailable
              ? `${plan.sessions.length} training sessions`
              : 'Training sessions unavailable'}
          </span>

          <Button
            kind="ghost"
            size="sm"
            onClick={onToggle}
            aria-expanded={expanded}
          >
            {expanded ? 'Hide details' : 'View details'}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="learning-plan-card__details">
          <Tabs>
            <TabList aria-label={`Details of ${plan.cohortName}`}>
              <Tab>Mentees</Tab>
              <Tab>Modules</Tab>
              <Tab>Sessions</Tab>
            </TabList>
            <TabPanels>
              <TabPanel>
                <LearningPlanMentees
                  cohortName={plan.cohortName}
                  mentees={plan.mentees}
                  activeMentees={plan.menteesCount ?? null}
                />
              </TabPanel>
              <TabPanel>
                <LearningPlanModuleList
                  modules={plan.modules}
                  available={plan.modulesAvailable === true}
                />
              </TabPanel>
              <TabPanel>
                <LearningPlanSessions
                  sessions={plan.sessions}
                  available={plan.sessionsAvailable === true}
                />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </div>
      )}
    </article>
  )
}

export default LearningPlanCard
