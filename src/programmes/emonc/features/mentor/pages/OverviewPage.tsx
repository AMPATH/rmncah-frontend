import { useEffect, useState } from 'react'

import MentorStatistics from '../components/dashboard/MentorStatistics'
import CohortProgress from '../components/dashboard/CohortProgress'
import UpcomingSessions from '../components/dashboard/UpcomingSessions'
import MenteeAttention from '../components/dashboard/MenteeAttention'
import RecentActivity from '../components/dashboard/RecentActivity'

import {
  getMentorDashboardData,
  type MentorDashboardData,
} from '../services/mentor-dashboard.service.ts'

import '../styles/mentor-dashboard.scss'

interface OverviewPageProps {
  title: string
}

function OverviewPage({ title }: OverviewPageProps) {
  const [dashboard, setDashboard] =
    useState<MentorDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true

    async function loadDashboard() {
      setLoading(true)
      setError(null)

      try {
        const data = await getMentorDashboardData()

        if (isMounted) {
          setDashboard(data)
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load your mentor overview.',
          )
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    void loadDashboard()

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <div className="mentor-dashboard">
      <header className="mentor-dashboard__header">
        <div>
          <span className="mentor-dashboard__eyebrow">
            MENTOR WORKSPACE
          </span>

          <h1>{title}</h1>

          <p>
            Manage your cohorts, support your mentees and monitor
            training progress.
          </p>
        </div>

        <div className="mentor-dashboard__welcome">
          <span className="mentor-dashboard__welcome-label">
            YOUR ROLE
          </span>
          <strong>Clinical Mentor</strong>
          <small>Mentorship and competency development</small>
        </div>
      </header>

      {loading ? (
        <div className="mentor-empty" role="status">
          Loading your mentor overview…
        </div>
      ) : error ? (
        <div className="mentor-empty" role="alert">
          Unable to load your mentor overview: {error}
        </div>
      ) : dashboard ? (
        <>
          <section className="mentor-dashboard__section">
            <div className="mentor-section-heading">
              <h2>At a glance</h2>
              <p>Your current mentorship overview.</p>
            </div>

            <MentorStatistics statistics={dashboard.statistics} />
          </section>

          <div className="mentor-dashboard__grid">
            <CohortProgress cohorts={dashboard.cohorts} />

            <UpcomingSessions
              sessions={dashboard.upcomingSessions}
              available={dashboard.sessionsAvailable}
            />
          </div>

          <section className="mentor-dashboard__section">
            <MenteeAttention />
          </section>

          <section className="mentor-dashboard__section">
            <RecentActivity />
          </section>

          {!dashboard.membershipsAvailable && (
            <div className="mentor-empty" role="status">
              Some cohort membership information could not be retrieved.
              Mentee totals may be unavailable.
            </div>
          )}

          {!dashboard.progressAvailable && (
            <div className="mentor-empty" role="status">
              Learning progress information is currently unavailable.
            </div>
          )}

          {!dashboard.sessionsAvailable && (
            <div className="mentor-empty" role="status">
              Some cohort session information could not be retrieved.
              The upcoming sessions list may be incomplete.
            </div>
          )}
        </>
      ) : null}

      <footer className="mentor-dashboard__footer">
        <span>EmONC Mentorship Training System</span>
        <span>Mentor workspace</span>
      </footer>
    </div>
  )
}

export default OverviewPage
