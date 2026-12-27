import { useEffect, useState } from 'react'
import { Button, InlineNotification, SkeletonPlaceholder } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import MentorStatistics from '../components/dashboard/MentorStatistics'
import CohortProgress from '../components/dashboard/CohortProgress'
import UpcomingSessions from '../components/dashboard/UpcomingSessions'
import MenteeAttention from '../components/dashboard/MenteeAttention'
import RecentActivity from '../components/dashboard/RecentActivity'

import { findMentorAssignmentId } from '../services/mentor-cohort.service'
import { getMentorDashboardData } from '../services/mentor-dashboard.service'
import type { MentorDashboardData } from '../services/mentor-dashboard.service'

import '../styles/mentor-dashboard.scss'

interface OverviewPageProps {
  title: string
}

const MISSING_ASSIGNMENT_ERROR = 'Your account has no active EmONC Mentor assignment.'

function OverviewPage({ title }: OverviewPageProps) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findMentorAssignmentId(user)

  const [dashboard, setDashboard] = useState<MentorDashboardData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!assignmentId) return
    let active = true

    getMentorDashboardData(assignmentId)
      .then((data) => {
        if (active) setDashboard(data)
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load your overview.')
        }
      })

    return () => {
      active = false
    }
  }, [assignmentId, reloadKey])

  function reload() {
    setDashboard(null)
    setLoadError('')
    setReloadKey((key) => key + 1)
  }

  const error = assignmentId ? loadError : MISSING_ASSIGNMENT_ERROR
  const warnings = dashboard?.warnings ?? []

  return (
    <div className="mentor-dashboard">
      <header className="mentor-dashboard__header">
        <span className="mentor-dashboard__eyebrow">MENTOR WORKSPACE</span>
        <h1>{title}</h1>
        <p>Manage your cohorts, support your mentees and monitor training progress.</p>
      </header>

      {(error || warnings.length > 0) && (
        <div className="mentor-dashboard__notice">
          <InlineNotification
            kind={error ? 'error' : 'warning'}
            lowContrast
            hideCloseButton
            title={error ? 'Your overview could not be loaded.' : 'Some information is unavailable.'}
            subtitle={error || warnings.join(' ')}
          />
          {assignmentId && (
            <Button kind="tertiary" size="sm" onClick={reload}>
              Try again
            </Button>
          )}
        </div>
      )}

      {!error && !dashboard && (
        <div className="mentor-dashboard__loading" role="status" aria-label="Loading your overview">
          <SkeletonPlaceholder />
          <SkeletonPlaceholder />
          <SkeletonPlaceholder />
        </div>
      )}

      {!error && dashboard && (
        <>
          <MentorStatistics dashboard={dashboard} />
          <div className="mentor-dashboard__grid">
            <CohortProgress cohorts={dashboard.cohorts} />
            <MenteeAttention items={dashboard.attention} available={dashboard.progressAvailable} />
            <UpcomingSessions sessions={dashboard.sessions} available={dashboard.sessionsAvailable} />
            <RecentActivity items={dashboard.activity} available={dashboard.progressAvailable} />
          </div>
        </>
      )}

      <footer className="mentor-dashboard__footer">
        <span>EmONC Mentorship Training System</span>
        <span>Mentor workspace</span>
      </footer>
    </div>
  )
}

export default OverviewPage
