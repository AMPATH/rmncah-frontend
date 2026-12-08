import type { MentorDashboardSession } from '../../services/mentor-dashboard.service.ts'

interface UpcomingSessionsProps {
  sessions: MentorDashboardSession[]
  available: boolean
}

function UpcomingSessions({
  sessions,
  available,
}: UpcomingSessionsProps) {
  return (
    <section className="mentor-panel mentor-upcoming">
      <div className="mentor-panel__heading">
        <div>
          <h2>Upcoming sessions</h2>
          <p>Your scheduled mentorship activities.</p>
        </div>

        <span className="mentor-panel__count">
          {available ? `${sessions.length} scheduled` : 'Unavailable'}
        </span>
      </div>

      {!available ? (
        <div className="mentor-empty" role="status">
          Session information is currently unavailable.
        </div>
      ) : sessions.length === 0 ? (
        <div className="mentor-empty">
          No upcoming training sessions.
        </div>
      ) : (
        <div className="mentor-session-list">
          {sessions.map((session) => (
            <article className="mentor-session" key={session.id}>
              <div className="mentor-session__date">
                <span>{session.date}</span>
                <strong>{session.time}</strong>
              </div>

              <div className="mentor-session__details">
                <h3>{session.title}</h3>

                <p>
                  {session.cohort} · {session.facility ?? 'Facility not available'}
                </p>

                <div className="mentor-session__meta">
                  <span className="mentor-session__type">
                    {session.sessionType}
                  </span>

                  <span>{session.location ?? 'Venue not provided'}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default UpcomingSessions
