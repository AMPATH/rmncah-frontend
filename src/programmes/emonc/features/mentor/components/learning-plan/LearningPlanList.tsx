import type { MentorApiLearningPlan } from '../../types/mentor.types.ts'
import LearningPlanCard from './LearningPlanCard'

interface LearningPlanListProps {
  plans: MentorApiLearningPlan[]
  totalPlans: number
  expandedPlanId: string | null
  onTogglePlan: (planId: string) => void
}

function LearningPlanList({
  plans,
  totalPlans,
  expandedPlanId,
  onTogglePlan,
}: LearningPlanListProps) {
  if (plans.length === 0) {
    return (
      <div className="learning-plan-empty">
        <h3>
          {totalPlans === 0
            ? 'No cohorts found'
            : 'No matching learning plans'}
        </h3>
        <p>
          {totalPlans === 0
            ? 'There are currently no cohorts assigned to your mentor account.'
            : 'Try changing your search term or filters to find a learning plan.'}
        </p>
      </div>
    )
  }

  return (
    <section className="learning-plan-list">
      <div className="learning-plan-list__header">
        <div>
          <h2>Learning plans</h2>
          <p>Monitor training progress and scheduled learning activities.</p>
        </div>

        <span>{plans.length} {plans.length === 1 ? 'plan' : 'plans'}</span>
      </div>

      <div className="learning-plan-list__items">
        {plans.map((plan) => (
          <LearningPlanCard
            key={plan.id}
            plan={plan}
            expanded={expandedPlanId === plan.id}
            onToggle={() => onTogglePlan(plan.id)}
          />
        ))}
      </div>
    </section>
  )
}

export default LearningPlanList
