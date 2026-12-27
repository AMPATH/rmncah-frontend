import { ProgressCell } from '../progress/ProgressCell'
import type { MentorApiLearningPlanModule } from '../../types/mentor.types.ts'

interface LearningPlanModuleListProps {
  modules: MentorApiLearningPlanModule[]
  available: boolean
}

function LearningPlanModuleList({
  modules,
  available,
}: LearningPlanModuleListProps) {
  return (
    <div className="learning-plan-modules">
      <div className="learning-plan-modules__header">
        <h4>Training modules</h4>
        <span>{available ? `${modules.length} modules` : 'Unavailable'}</span>
      </div>

      {!available ? (
        <p className="learning-plan-sessions__empty">
          Assigned module information is incomplete or unavailable from the backend.
        </p>
      ) : modules.length === 0 ? (
        <p className="learning-plan-sessions__empty">
          No training modules have been assigned to this cohort.
        </p>
      ) : (
        modules.map((module) => (
          <article className="learning-plan-module" key={module.id}>
            <div className="learning-plan-module__top">
              <div>
                <h5>{module.title}</h5>
                {module.description && <p>{module.description}</p>}
              </div>
            </div>

            <div className="learning-plan-module__progress">
              <ProgressCell
                value={module.progress?.averageProgress}
                label={`Average progress in ${module.title}`}
                emptyText={module.progress ? 'No progress recorded yet' : 'Progress unavailable'}
              />
              {module.progress && module.progress.trackedMentees > 0 && (
                <span>
                  {module.progress.completedMentees} of {module.progress.trackedMentees}{' '}
                  {module.progress.trackedMentees === 1 ? 'mentee' : 'mentees'} completed
                </span>
              )}
            </div>

            <p className="learning-plan-module__competency">
              Curriculum sections:{' '}
              <strong>
                {module.sectionsCount ?? 'Unavailable'}
              </strong>
            </p>
          </article>
        ))
      )}
    </div>
  )
}

export default LearningPlanModuleList
