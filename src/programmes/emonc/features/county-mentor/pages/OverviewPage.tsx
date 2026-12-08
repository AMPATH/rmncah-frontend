import { useEffect, useState } from 'react'

import {
  ArrowRight,
  Document,
  UserMultiple,
} from '@carbon/icons-react'
import { Button } from '@carbon/react'

import CountyStatistics from '../components/dashboard/CountyStatistics'
import RequiresAttention from '../components/dashboard/RequiresAttention'
import ProgrammePerformance from '../components/dashboard/ProgrammePerformance'
import AssessmentFollowUp from '../components/dashboard/AssessmentFollowUp'
import CohortSubmissions from '../components/dashboard/CohortSubmissions'
import FacilityCoverage from '../components/dashboard/FacilityCoverage'
import RecentActivity from '../components/dashboard/RecentActivity'
import UpcomingActivities from '../components/dashboard/UpcomingActivities'

import { countyProgressApi } from '../services/county-progress.api'
import type {
  CountyMentorProgressSummary,
  CountyProgressResponse,
} from '../types/county-progress.types'
import type {
  CountyStatistic,
  ProgrammePerformanceItem,
} from '../types/county-mentor.types'

import '../styles/county-mentor-dashboard.scss'

interface OverviewPageProps {
  title: string
  onNavigate: (path: string) => void
}

function isValidPercentage(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100
}

function getAverageRecordedProgress(
  progress: CountyProgressResponse | null,
): number | null {
  if (!progress || !Array.isArray(progress.menteeProgress)) {
    return null
  }

  const percentages = progress.menteeProgress
    .map((item) => item.progressPercentage)
    .filter(isValidPercentage)

  if (percentages.length === 0) {
    return null
  }

  const average =
    percentages.reduce((total, value) => total + value, 0) /
    percentages.length

  return Math.round(average * 10) / 10
}

function mapMentorPerformance(
  summaries: CountyMentorProgressSummary[] | undefined,
): ProgrammePerformanceItem[] {
  if (!Array.isArray(summaries)) {
    return []
  }

  return summaries
    .filter(
      (summary) =>
        summary.mentorId &&
        summary.mentorName &&
        isValidPercentage(summary.averageProgress),
    )
    .map((summary) => ({
      id: summary.mentorId,
      label: summary.mentorName,
      value: summary.averageProgress,
      detail: `${summary.totalCohorts} cohorts · ${summary.totalMentees} mentees`,
    }))
}

function OverviewPage({ title, onNavigate }: OverviewPageProps) {
  const [progress, setProgress] = useState<CountyProgressResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadCountyProgress() {
      setLoading(true)
      setLoadError(false)

      try {
        const response = await countyProgressApi.getCountyProgress()

        if (!cancelled) {
          setProgress(response)
        }
      } catch {
        if (!cancelled) {
          setProgress(null)
          setLoadError(true)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadCountyProgress()

    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const averageProgress = getAverageRecordedProgress(progress)

  const statistics: CountyStatistic[] = [
    {
      id: 'mentors',
      label: 'Mentors',
      value: progress?.totalMentors ?? null,
      description: 'Total mentors reported by the county progress service.',
    },
    {
      id: 'mentees',
      label: 'Mentees',
      value: progress?.totalMentees ?? null,
      description: 'Total mentees reported by the county progress service.',
    },
    {
      id: 'average-progress',
      label: 'Average recorded progress',
      value: averageProgress,
      suffix: averageProgress === null ? undefined : '%',
      description:
        'Mean of the available mentee progress records across assignments.',
    },
  ]

  const mentorPerformance = mapMentorPerformance(
    progress?.mentorSummaries,
  )

  return (
    <main className="county-overview">
      <header className="county-overview__header">
        <div className="county-overview__intro">
          <div className="county-overview__eyebrow">
            <span className="county-overview__eyebrow-dot" />
            EMONC MENTORSHIP / COUNTY WORKSPACE
          </div>

          <h1>{title}</h1>

          <p>
            Monitor county mentorship activity, follow up on facility
            assessments, and coordinate programme delivery.
          </p>
        </div>

        <div className="county-overview__header-actions">
          <Button
            className="county-overview__reports-button"
            kind="secondary"
            size="md"
            renderIcon={Document}
            onClick={() => onNavigate('/county-mentor/reports')}
          >
            View reports
          </Button>

          <Button
            className="county-overview__assessments-button"
            kind="primary"
            size="md"
            renderIcon={ArrowRight}
            onClick={() => onNavigate('/county-mentor/site-assessments')}
          >
            Site assessments
          </Button>
        </div>
      </header>

      <section className="county-overview__snapshot">
        <div>
          <span className="county-overview__section-label">
            COUNTY SNAPSHOT
          </span>
          <h2>Programme at a glance</h2>
        </div>

        <p>Current mentorship network and participation</p>
      </section>

      {loading && (
        <div className="county-empty" role="status">
          <span>Loading county progress from the backend...</span>
        </div>
      )}

      {loadError && (
        <div className="county-empty" role="alert">
          <strong>County progress could not be loaded</strong>
          <span>
            The dashboard could not retrieve the county progress data.
            Please try again.
          </span>
          <Button
            kind="ghost"
            size="sm"
            onClick={() => setRefreshKey((current) => current + 1)}
          >
            Retry
          </Button>
        </div>
      )}

      <CountyStatistics
        statistics={statistics}
        loading={loading}
        unavailable={loadError}
      />

      <section className="county-overview__attention-section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-label">
              FOLLOW-UP REQUIRED
            </span>
            <h2>Requires attention</h2>
            <p>
              Review outstanding items and take the next programme action.
            </p>
          </div>

          <span className="county-overview__total">
            Not available
          </span>
        </div>

        <RequiresAttention
          items={[]}
          unavailable
          onNavigate={onNavigate}
        />
      </section>

      <section className="county-overview__performance-section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-label">
              PROGRAMME MONITORING
            </span>
            <h2>Performance and assessment</h2>
            <p>
              Track mentorship progress and outstanding facility findings.
            </p>
          </div>
        </div>

        <div className="county-overview__primary-grid">
          <ProgrammePerformance
            performance={mentorPerformance}
            unavailable={loadError}
          />

          <AssessmentFollowUp
            openFindings={null}
            unavailable
            onNavigate={onNavigate}
          />
        </div>
      </section>

      <section className="county-overview__submissions-section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-label">
              MENTORSHIP DELIVERY
            </span>
            <h2>Submission review</h2>
            <p>
              Completed cohorts submitted by mentors for county review.
            </p>
          </div>
        </div>

        <CohortSubmissions
          submissions={[]}
          unavailable
          onNavigate={onNavigate}
        />
      </section>

      <section className="county-overview__network-section">
        <div className="county-overview__section-heading">
          <div>
            <span className="county-overview__section-label">
              COUNTY NETWORK
            </span>
            <h2>Facilities and activity</h2>
            <p>
              Review facility participation, recent updates, and planned
              coordination activities.
            </p>
          </div>
        </div>

        <div className="county-overview__secondary-grid">
          <FacilityCoverage
            facilities={[]}
            unavailable
            onNavigate={onNavigate}
          />

          <div className="county-overview__activity-column">
            <RecentActivity activities={[]} unavailable />
            <UpcomingActivities activities={[]} unavailable />
          </div>
        </div>
      </section>

      <section className="county-overview__management">
        <div className="county-overview__management-copy">
          <span className="county-overview__management-icon">
            <UserMultiple size={20} />
          </span>

          <div>
            <span className="county-overview__section-label">
              WORKSPACE SHORTCUTS
            </span>
            <h2>County programme management</h2>
            <p>
              Access the teams and programme areas you coordinate.
            </p>
          </div>
        </div>

        <div className="county-overview__management-actions">
          <Button
            kind="tertiary"
            size="md"
            onClick={() => onNavigate('/county-mentor/mentors')}
          >
            Manage mentors
          </Button>

          <Button
            kind="tertiary"
            size="md"
            onClick={() => onNavigate('/county-mentor/mentees')}
          >
            Manage mentees
          </Button>

          <Button
            kind="tertiary"
            size="md"
            onClick={() => onNavigate('/county-mentor/certification')}
          >
            Certification
          </Button>

          <Button
            kind="tertiary"
            size="md"
            onClick={() => onNavigate('/county-mentor/reports')}
          >
            Reports
          </Button>
        </div>
      </section>

      <footer className="county-overview__footer">
        <span>EmONC Mentorship Training System</span>
        <span>County Mentor workspace</span>
      </footer>
    </main>
  )
}

export default OverviewPage
