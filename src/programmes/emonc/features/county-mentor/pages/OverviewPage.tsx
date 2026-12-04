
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

import { countyMentorDashboardData } from '../data/countyMentorDashboardData'
import '../styles/county-mentor-dashboard.scss'

interface OverviewPageProps {
  title: string
  onNavigate: (path: string) => void
}

function OverviewPage({ title, onNavigate }: OverviewPageProps) {
  const {
    statistics,
    attentionItems,
    performance,
    openFindings,
    cohortSubmissions,
    facilities,
    recentActivities,
    upcomingActivities,
  } = countyMentorDashboardData

  const attentionCount = attentionItems.reduce(
    (total, item) => total + item.count,
    0,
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

      <CountyStatistics statistics={statistics} />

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
            {attentionCount} outstanding items
          </span>
        </div>

        <RequiresAttention
          items={attentionItems}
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
          <ProgrammePerformance performance={performance} />

          <AssessmentFollowUp
            openFindings={openFindings}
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
          submissions={cohortSubmissions}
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
            facilities={facilities}
            onNavigate={onNavigate}
          />

          <div className="county-overview__activity-column">
            <RecentActivity activities={recentActivities} />
            <UpcomingActivities activities={upcomingActivities} />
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
