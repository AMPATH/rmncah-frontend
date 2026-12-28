import { Button } from '@carbon/react'
import { Certificate, Dashboard, Education, Report, Trophy } from '@carbon/icons-react'

import MenteeLoadState from '../components/MenteeLoadState'
import NotificationIcon from '../../notifications/components/NotificationIcon'
import { Empty, Kpi, OutOf, PageHeader, Panel, Progress, Status, Bar } from '../components/ui/MenteeUi'
import {
  assessmentTone,
  cohortTone,
  formatDate,
  formatSessionTime,
  moduleTone,
  supportTone,
} from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import { useMenteeFacilities, useMenteePlaceId } from '../hooks/useMenteeFacilities'
import { getCohortHistory, getMenteeOverview, type MenteeCohort } from '../services/mentee.service.ts'
import { formatWhen, getNotifications } from '../../notifications/services/notifications.service.ts'
import { getSupportRequests } from '../services/support.service.ts'

import '../../notifications/styles/notifications.scss'

interface OverviewPageProps {
  title: string
  onNavigate?: (path: string) => void
}

// The dashboard is needed; the rest of the page still shows without the others.
async function loadOverview(placeId: string | null) {
  const [overview, history, support, notifications] = await Promise.allSettled([
    getMenteeOverview(),
    getCohortHistory(placeId),
    getSupportRequests(),
    getNotifications(5),
  ])
  if (overview.status === 'rejected') throw overview.reason

  // Every past cohort when the report can be read, else the current one.
  const current = overview.value.cohort
  const cohorts: MenteeCohort[] =
    history.status === 'fulfilled' && history.value.length > 0
      ? history.value
      : current
        ? [{ id: current.id, name: current.name, status: 'Active' }]
        : []

  return {
    overview: overview.value,
    cohorts,
    support: support.status === 'fulfilled' ? support.value : null,
    notifications: notifications.status === 'fulfilled' ? notifications.value : null,
  }
}

const competencyText = {
  Assessed: 'Final exam passed',
  'Final exam to pass': 'Pass the final exam to be assessed',
  'No final exam yet': 'No final exam on your modules yet',
}

function OverviewPage({ title, onNavigate }: OverviewPageProps) {
  const placeId = useMenteePlaceId()
  const { data, loading, error, reload } = useMenteeData(() => loadOverview(placeId))
  const facilities = useMenteeFacilities()
  if (!data) {
    return (
      <div className="mws-page">
        <PageHeader title={title} subtitle="Where your training stands today." />
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="overview" />
      </div>
    )
  }

  const { overview, cohorts, support, notifications } = data
  const { learning, assessments, mentor, cohort } = overview
  const firstName = overview.name.split(' ')[0] || overview.name
  const facilityName =
    overview.facilityName ??
    facilities.find((facility) => facility.id === overview.facilityId)?.name ??
    facilities[0]?.name ??
    null
  const openSupport = support?.filter((item) => item.stage !== 'done') ?? []
  const latestSupport = openSupport[0] ?? support?.[0] ?? null
  const passed = assessments.filter((item) => item.status === 'Passed').length
  const toTake = assessments.filter((item) => item.status !== 'Passed' && !item.locked)
  const nextSessions = overview.sessions.slice(0, 3)

  const viewAll = (path: string, label = 'View all') =>
    onNavigate ? (
      <Button kind="ghost" size="sm" onClick={() => onNavigate(path)}>
        {label}
      </Button>
    ) : null

  return (
    <div className="mws-page">
      <PageHeader
        eyebrow={cohort?.name ?? null}
        title={`Welcome back, ${firstName}`}
        subtitle="Here is where your training stands today."
        actions={
          onNavigate ? (
            <Button kind="tertiary" size="md" renderIcon={Report} onClick={() => onNavigate('/mentee/report')}>
              View my report
            </Button>
          ) : undefined
        }
      />


      <section className="mws-kpis" aria-label="Summary">
        <Kpi
          icon={<Dashboard size={16} />}
          label="Overall progress"
          value={`${learning.progress}%`}
          sub={`Across ${learning.totalModules} ${learning.totalModules === 1 ? 'module' : 'modules'}`}
        >
          <Bar value={learning.progress} label="Overall progress" />
        </Kpi>
        <Kpi
          icon={<Education size={16} />}
          label="Modules completed"
          value={<OutOf value={learning.completedModules} total={learning.totalModules} />}
          sub={`${learning.inProgressModules} in progress`}
        />
        <Kpi
          icon={<Certificate size={16} />}
          label="Quizzes passed"
          value={<OutOf value={passed} total={assessments.length} />}
          sub={toTake.length > 0 ? `${toTake.length} ready to take` : 'None ready to take'}
        />
        <Kpi icon={<Trophy size={16} />} label="Competency" value={overview.competency === 'Assessed' ? 'Assessed' : 'Not yet'} sub={competencyText[overview.competency]} />
      </section>

      <div className="mws-grid">
        <div className="mws-grid__wide">
          <Panel id="mentee-overview-modules" title="My modules" count={learning.totalModules} action={viewAll('/mentee/cohort')}>
            {learning.modules.length === 0 ? (
              <Empty title="No modules yet">
                <p>Modules appear here once they are given to your cohort.</p>
              </Empty>
            ) : (
              <div className="mws-table-wrap">
                <table className="mws-table">
                  <thead>
                    <tr>
                      <th scope="col">Module</th>
                      <th scope="col">Progress</th>
                      <th scope="col" className="mws-table__end">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {learning.modules.map((module) => (
                      <tr key={module.id}>
                        <td>
                          <div className="mws-row-title">
                            <span className="mws-row-title__icon" aria-hidden="true">
                              <Education size={18} />
                            </span>
                            <div>
                              <span className="mws-row-title__name">{module.title}</span>
                              <span className="mws-row-title__meta">
                                {module.completedSections} of {module.sectionsCount} sections done
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="mws-table__progress">
                          <Progress value={module.progress} label={`${module.title} progress`} />
                        </td>
                        <td className="mws-table__end">
                          <Status tone={moduleTone[module.status]}>{module.status}</Status>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel
            id="mentee-overview-notifications"
            title="Latest notifications"
            count={notifications ? notifications.filter((item) => !item.read).length || undefined : undefined}
          >
            {notifications === null ? (
              <Empty title="Not available">
                <p>Your notifications could not be loaded.</p>
              </Empty>
            ) : notifications.length === 0 ? (
              <Empty title="All caught up">
                <p>You have no notifications.</p>
              </Empty>
            ) : (
              <ul className="mws-list">
                {notifications.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <NotificationIcon kind={item.kind} />
                    <div className="mws-list__main">
                      <strong>{item.title}</strong>
                      <p>{item.message}</p>
                    </div>
                    <span className="mws-list__side">
                      {formatWhen(item.createdAt)}
                      {!item.read && <span className="cds--visually-hidden"> (unread)</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel id="mentee-overview-sessions" title="Upcoming sessions" count={overview.sessions.length} action={viewAll('/mentee/schedule')}>
            {nextSessions.length === 0 ? (
              <Empty title="Nothing planned">
                <p>Sessions your mentor plans for your modules will show here.</p>
              </Empty>
            ) : (
              <ul className="mws-list">
                {nextSessions.map((session) => (
                  <li key={session.id}>
                    <span className="mws-date-badge" aria-hidden="true">
                      <strong>{new Date(`${session.startDate}T00:00:00`).getDate()}</strong>
                      {new Date(`${session.startDate}T00:00:00`).toLocaleDateString('en-GB', { month: 'short' })}
                    </span>
                    <div className="mws-list__main">
                      <strong>{session.title}</strong>
                      <p>
                        {formatSessionTime(session)}
                        {session.venue ? ` · ${session.venue}` : ''}
                      </p>
                    </div>
                    {session.happeningNow && <Status tone="green">Now</Status>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel id="mentee-overview-quizzes" title="Quizzes to take" count={toTake.length} action={viewAll('/mentee/assessments')}>
            {toTake.length === 0 ? (
              <Empty title="Nothing to take now">
                <p>Quizzes open as you finish sections and their required materials.</p>
              </Empty>
            ) : (
              <ul className="mws-list">
                {toTake.slice(0, 3).map((quiz) => (
                  <li key={quiz.id} className="mws-list__row--center">
                    <div className="mws-list__main">
                      <strong>{quiz.title}</strong>
                      <p>
                        {quiz.moduleTitle} · pass mark {quiz.passMark}%
                      </p>
                    </div>
                    <Status tone={assessmentTone[quiz.status]}>{quiz.status}</Status>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel id="mentee-overview-details" title="My details">
            <div className="mws-panel__body">
              <dl className="mws-facts">
                <div>
                  <dt>Name</dt>
                  <dd>{overview.name}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{overview.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{overview.phone ?? 'Not given'}</dd>
                </div>
                <div>
                  <dt>Facility</dt>
                  <dd>{facilityName ?? 'Not available'}</dd>
                </div>
                {overview.joinedAt && (
                  <div>
                    <dt>Joined</dt>
                    <dd>{formatDate(overview.joinedAt)}</dd>
                  </div>
                )}
              </dl>
            </div>
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel id="mentee-overview-mentor" title="My mentor">
            {mentor ? (
              <div className="mws-panel__body">
                <dl className="mws-facts">
                  <div>
                    <dt>Mentor</dt>
                    <dd>{mentor.name}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{mentor.email ?? 'Not given'}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{mentor.phone ?? 'Not given'}</dd>
                  </div>
                  {cohort && (
                    <div>
                      <dt>Cohort</dt>
                      <dd>{cohort.name}</dd>
                    </div>
                  )}
                </dl>
              </div>
            ) : (
              <Empty title="No mentor yet">
                <p>Your mentor shows here once you are in an active cohort.</p>
              </Empty>
            )}
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel id="mentee-overview-support" title="Latest challenge" action={viewAll('/mentee/challenges')}>
            {support === null ? (
              <Empty title="Not available">
                <p>Your challenges could not be loaded.</p>
              </Empty>
            ) : latestSupport ? (
              <div className="mws-panel__body">
                <div className="mws-list__main mws-split">
                  <div>
                    <strong>{latestSupport.title}</strong>
                    <p>
                      {latestSupport.facilityName || latestSupport.categoryLabel} · reported{' '}
                      {formatDate(latestSupport.reportedAt, 'short')}
                    </p>
                  </div>
                  <span>
                    <Status tone={supportTone[latestSupport.stage]}>{latestSupport.status}</Status>
                  </span>
                </div>
                {(latestSupport.resolution || latestSupport.reviewNotes) && (
                  <p className="mws-quote">Latest: {latestSupport.resolution || latestSupport.reviewNotes}</p>
                )}
              </div>
            ) : (
              <Empty title="No challenges">
                <p>Report a challenge that gets in the way of your training.</p>
              </Empty>
            )}
          </Panel>
        </div>

        <div className="mws-grid__cell">
          <Panel id="mentee-overview-cohorts" title="My cohorts" count={cohorts.length}>
            {cohorts.length === 0 ? (
              <Empty title="No cohort yet">
                <p>You will see your cohort once you are added to one.</p>
              </Empty>
            ) : (
              <ul className="mws-list">
                {cohorts.map((item) => (
                  <li key={item.id} className="mws-list__row--center">
                    <div className="mws-list__main">
                      <strong>{item.name}</strong>
                      {cohort?.id === item.id && (cohort.startDate || cohort.endDate) && (
                        <p>
                          {cohort.startDate ? formatDate(cohort.startDate, 'short') : 'No start date'} –{' '}
                          {cohort.endDate ? formatDate(cohort.endDate, 'short') : 'no end date'}
                        </p>
                      )}
                    </div>
                    <Status tone={cohortTone[item.status]}>{item.status}</Status>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

      </div>
    </div>
  )
}

export default OverviewPage
