import { Tag } from '@carbon/react'

import type { MentorApiLearningPlanSession } from '../../types/mentor.types.ts'

interface LearningPlanSessionsProps {
  sessions: MentorApiLearningPlanSession[]
  available: boolean
}

function getSessionTagType(
  status: MentorApiLearningPlanSession['status'],
): 'gray' | 'blue' | 'green' | 'red' {
  switch (status) {
    case 'Scheduled':
    case 'In Progress':
      return 'blue'
    case 'Completed':
      return 'green'
    case 'Cancelled':
      return 'red'
    case 'Postponed':
    default:
      return 'gray'
  }
}

function LearningPlanSessions({
  sessions,
  available,
}: LearningPlanSessionsProps) {
  return (
    <div className="learning-plan-sessions">
      <div className="learning-plan-sessions__header">
        <h4>Training sessions</h4>
        <span>{available ? `${sessions.length} sessions` : 'Unavailable'}</span>
      </div>

      {!available ? (
        <p className="learning-plan-sessions__empty">
          Training session information is incomplete or unavailable from the backend.
        </p>
      ) : sessions.length === 0 ? (
        <p className="learning-plan-sessions__empty">
          No training sessions have been scheduled for this cohort.
        </p>
      ) : (
        <div className="learning-plan-sessions__list">
          {sessions.map((session) => (
            <article className="learning-plan-session" key={session.id}>
              <div className="learning-plan-session__date">
                <strong>{session.scheduledDate}</strong>
                <span>
                  {session.startTime} – {session.endTime}
                </span>
              </div>

              <div className="learning-plan-session__details">
                <strong>{session.title}</strong>
                <span>
                  {session.moduleTitle} · {session.sessionType}
                </span>
                <span>{session.location ?? 'Venue not specified'}</span>
              </div>

              <Tag type={getSessionTagType(session.status)}>
                {session.status}
              </Tag>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default LearningPlanSessions
