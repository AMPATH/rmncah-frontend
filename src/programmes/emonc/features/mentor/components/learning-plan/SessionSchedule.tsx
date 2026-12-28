import type { MentorApiLearningPlanSession } from '../../types/mentor.types'
import { StatusTag } from '../../../county-mentor/components/shared/PageParts'
import RecordTable from '../../../county-mentor/components/shared/RecordTable'
import type { Column } from '../../../county-mentor/components/shared/RecordTable'
import { formatDate } from '../../../county-mentor/components/shared/labels'
import { statusKey } from '../shared/mentorLabels'
import { byDate, isLate } from './sessionTimes'

interface SessionScheduleProps {
  sessions: MentorApiLearningPlanSession[]
  // Shows which cohort each session is for.
  withCohort?: boolean
}

// Training sessions: those still to come first, then the finished ones.
function SessionSchedule({ sessions, withCohort }: SessionScheduleProps) {
  const cohortColumn: Column<MentorApiLearningPlanSession> = {
    key: 'cohort',
    header: 'Cohort',
    value: (session) => session.cohortName,
  }

  return (
    <RecordTable
      title="Training sessions"
      rows={[...sessions].sort(byDate)}
      rowId={(session) => session.id}
      searchText={(session) => `${session.title} ${session.moduleTitle} ${session.location ?? ''}`}
      filters={[
        ...(withCohort ? [{ key: 'cohort', all: 'All cohorts', value: (session: MentorApiLearningPlanSession) => session.cohortName }] : []),
        { key: 'status', all: 'All statuses', value: (session) => session.status },
      ]}
      empty="No training sessions yet. Schedule them in My Cohorts."
      columns={[
        {
          key: 'title',
          header: 'Session',
          value: (session) => session.title,
          cell: (session) => (
            <div className="county-table__name">
              {session.title}
              <span>{session.moduleTitle}</span>
            </div>
          ),
        },
        ...(withCohort ? [cohortColumn] : []),
        {
          key: 'when',
          header: 'When',
          onPhone: true,
          value: (session) => `${session.scheduledDate} ${session.startTime}`,
          cell: (session) => (
            <div className="county-table__name">
              {formatDate(session.scheduledDate)}
              <span>
                {session.startTime}–{session.endDate === session.scheduledDate ? '' : `${formatDate(session.endDate)}, `}
                {session.endTime}
              </span>
            </div>
          ),
        },
        { key: 'type', header: 'Type', value: (session) => session.sessionType },
        { key: 'venue', header: 'Venue', value: (session) => session.location, cell: (session) => session.location || 'Not set' },
        {
          key: 'status',
          header: 'Status',
          onPhone: true,
          value: (session) => session.status,
          cell: (session) => (
            <div className="county-table__name">
              <StatusTag status={statusKey(session.status)} />
              {isLate(session) && <span>Date has passed</span>}
            </div>
          ),
        },
      ]}
    />
  )
}

export default SessionSchedule
