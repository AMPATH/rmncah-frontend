import { Tile } from '@carbon/react'

import type { MentorApiLearningPlan } from '../../types/mentor.types.ts'

interface LearningPlanSummaryProps {
  plans: MentorApiLearningPlan[]
}

function LearningPlanSummary({ plans }: LearningPlanSummaryProps) {
  const totalPlans = plans.length

  const activePlans = plans.filter(
    (plan) => plan.status === 'Active',
  ).length

  const completedPlans = plans.filter(
    (plan) => plan.status === 'Completed',
  ).length

  const modulesAvailable = plans.every(
    (plan) => plan.modulesAvailable === true,
  )

  const assignedModules = modulesAvailable
    ? plans.reduce((total, plan) => total + plan.modules.length, 0)
    : null

  const summaryItems = [
    { id: 'total', label: 'Total learning plans', value: totalPlans },
    { id: 'active', label: 'Active plans', value: activePlans },
    { id: 'completed', label: 'Completed plans', value: completedPlans },
    {
      id: 'modules',
      label: 'Assigned modules',
      value: assignedModules,
    },
  ]

  return (
    <section
      className="learning-plan-summary"
      aria-label="Learning plan summary"
    >
      {summaryItems.map((item) => (
        <Tile className="learning-plan-summary__item" key={item.id}>
          <span>{item.label}</span>
          <strong>{item.value ?? 'Unavailable'}</strong>
        </Tile>
      ))}
    </section>
  )
}

export default LearningPlanSummary
