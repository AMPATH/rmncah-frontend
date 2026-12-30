import type { ReactNode } from 'react'

import type { MenteeOverview } from '../services/mentee.service.ts'
import { formatDate, formatSessionTime } from './ui/menteeFormat'
import { Empty, Panel, Status } from './ui/MenteeUi'

// "30 days left", from a date such as 2027-01-29.
function timeLeft(endDate: string): string {
  const end = new Date(`${endDate.slice(0, 10)}T00:00:00`).getTime()
  const days = Math.round((end - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
  if (days < 0) return 'the end date has passed'
  if (days === 0) return 'ends today'
  return days === 1 ? '1 day left' : `${days} days left`
}

// The cohort the mentee is in now: who runs it, where and when.
// overview is null when it could not be loaded.
function CohortDetails({ overview }: { overview: MenteeOverview | null }) {
  const cohort = overview?.cohort
  if (!overview || !cohort) {
    return (
      <Panel id="mentee-cohort-details" title="Cohort details">
        <Empty title={overview ? 'No active cohort' : 'Not available'}>
          <p>{overview ? 'The details show here while your cohort is active.' : 'The cohort details could not be loaded.'}</p>
        </Empty>
      </Panel>
    )
  }

  const { mentor, sessions } = overview
  const session = sessions[0]
  const facts: [string, ReactNode][] = [
    ['Cohort', cohort.name],
    ['Facility', cohort.facilityName ?? overview.facilityName ?? 'Not available'],
    ['Starts', cohort.startDate ? formatDate(cohort.startDate) : 'Not set'],
    ['Ends', cohort.endDate ? `${formatDate(cohort.endDate)} (${timeLeft(cohort.endDate)})` : 'Not set'],
    ['Mentor', mentor?.name ?? 'Not available'],
    ['Mentor email', mentor?.email ? <a href={`mailto:${mentor.email}`}>{mentor.email}</a> : 'Not given'],
    ['Mentor phone', mentor?.phone ? <a href={`tel:${mentor.phone.replace(/\s/g, '')}`}>{mentor.phone}</a> : 'Not given'],
    [
      'Next session',
      session ? [session.title, formatSessionTime(session), session.venue].filter(Boolean).join(' · ') : 'None planned',
    ],
  ]

  return (
    <Panel id="mentee-cohort-details" title="Cohort details" action={<Status tone="green">Active</Status>}>
      <div className="mws-panel__body">
        <dl className="mws-facts mws-facts--columns">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  )
}

export default CohortDetails
