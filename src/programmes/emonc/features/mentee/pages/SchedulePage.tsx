import { Calendar, Events, Location, Time } from '@carbon/icons-react'

import MenteeLoadState from '../components/MenteeLoadState'
import { Empty, Kpi, PageHeader, Panel, Status } from '../components/ui/MenteeUi'
import { formatSessionTime } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import { getMenteeSessions } from '../services/mentee.service.ts'

interface SchedulePageProps {
  title: string
}

// Upcoming and running sessions for the modules given to the mentee's cohort.
function SchedulePage({ title }: SchedulePageProps) {
  const { data: sessions, loading, error, reload } = useMenteeData(getMenteeSessions)
  const header = <PageHeader title={title} subtitle="Your mentorship sessions and when they take place." />

  if (!sessions) {
    return (
      <div className="mws-page">
        {header}
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="schedule" />
      </div>
    )
  }

  const next = sessions[0] ?? null
  const inSevenDays = (() => {
    const limit = new Date()
    limit.setDate(limit.getDate() + 7)
    return sessions.filter((session) => new Date(`${session.startDate.slice(0, 10)}T00:00:00`) <= limit).length
  })()

  return (
    <div className="mws-page">
      {header}

      <section className="mws-kpis" aria-label="Summary">
        <Kpi icon={<Events size={16} />} label="Upcoming sessions" value={sessions.length} sub="Planned for your cohort" />
        <Kpi icon={<Calendar size={16} />} label="Next 7 days" value={inSevenDays} sub="Sessions this week" />
        <Kpi
          icon={<Time size={16} />}
          label="Next session"
          value={next ? new Date(`${next.startDate.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '–'}
          sub={next ? (next.startTime ?? 'Time not set') : 'Nothing planned'}
        />
      </section>

      {next && (
        <section className="mws-panel mws-next-session" aria-labelledby="mentee-next-session">
          <div className="mws-next-session__date" aria-hidden="true">
            <strong>{new Date(`${next.startDate.slice(0, 10)}T00:00:00`).getDate()}</strong>
            {new Date(`${next.startDate.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { month: 'short' })}
          </div>
          <div className="mws-next-session__body">
            <span className="mws-page__eyebrow">{next.happeningNow ? 'Happening now' : 'Next session'}</span>
            <h2 id="mentee-next-session" className="mws-module__title">
              {next.title}
            </h2>
            <p className="mws-row-title__meta">
              {next.moduleTitle ? `${next.moduleTitle} · ` : ''}
              {next.type}
            </p>
            <ul className="mws-next-session__facts">
              <li>
                <Time size={16} aria-hidden="true" /> {formatSessionTime(next)}
              </li>
              <li>
                <Location size={16} aria-hidden="true" /> {next.venue ?? 'Venue not set'}
              </li>
            </ul>
            {(next.description || next.notes) && <p className="mws-detail__text">{next.description || next.notes}</p>}
          </div>
        </section>
      )}

      <Panel id="mentee-schedule" title="All upcoming sessions" count={sessions.length}>
        {sessions.length === 0 ? (
          <Empty title="Nothing planned yet">
            <p>Sessions your mentor plans for your modules will show here.</p>
          </Empty>
        ) : (
          <div className="mws-table-wrap">
            <table className="mws-table">
              <thead>
                <tr>
                  <th scope="col">Session</th>
                  <th scope="col">When</th>
                  <th scope="col">Venue</th>
                  <th scope="col">Type</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td>
                      <span className="mws-row-title__name">{session.title}</span>
                      {session.moduleTitle && <span className="mws-row-title__meta">{session.moduleTitle}</span>}
                    </td>
                    <td className="mws-table__nowrap">{formatSessionTime(session)}</td>
                    <td>{session.venue ?? 'Not set'}</td>
                    <td>
                      {session.happeningNow ? <Status tone="green">Now</Status> : <Status tone="blue">{session.type}</Status>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}

export default SchedulePage
