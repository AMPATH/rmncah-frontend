
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button, InlineNotification, SkeletonPlaceholder } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import LearningPlanSummary from '../components/learning-plan/LearningPlanSummary'
import LearningPlanFilters from '../components/learning-plan/LearningPlanFilters'
import LearningPlanList from '../components/learning-plan/LearningPlanList'

import { findMentorAssignmentId } from '../services/mentor-cohort.service'
import { getMentorLearningPlans } from '../services/mentor-learning-plan.service'

import type { MentorApiLearningPlan } from '../types/mentor.types'

import '../styles/mentor-learning-plan.scss'

interface LearningPlanPageProps {
  title: string
}

const MISSING_ASSIGNMENT_ERROR =
  'No active EmONC mentor facility assignment was found for your account. Contact your County RH Mentor to verify your assignment.'

function LearningPlanPage({ title }: LearningPlanPageProps) {
  const { state } = useAuth()

  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findMentorAssignmentId(user)

  const [plans, setPlans] = useState<MentorApiLearningPlan[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCohort, setSelectedCohort] = useState('All cohorts')
  const [selectedStatus, setSelectedStatus] = useState('All statuses')
  // The overview page links here with the cohort to open.
  const [searchParams] = useSearchParams()
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(
    searchParams.get('cohort'),
  )

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    if (!assignmentId) {
      return () => {
        active = false
      }
    }

    getMentorLearningPlans(assignmentId)
      .then((result) => {
        if (!active) return

        setPlans(result.plans)
        setWarnings(result.warnings)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load cohort learning plans.',
        )
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [assignmentId, reloadKey])

  const cohortOptions = useMemo(
    () => [...new Set(plans.map((plan) => plan.cohortName))],
    [plans],
  )

  const filteredPlans = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return plans.filter((plan) => {
      const matchesSearch =
        normalizedSearch === '' ||
        plan.title.toLowerCase().includes(normalizedSearch) ||
        plan.cohortName.toLowerCase().includes(normalizedSearch) ||
        (plan.facility ?? '').toLowerCase().includes(normalizedSearch)

      const matchesCohort =
        selectedCohort === 'All cohorts' ||
        plan.cohortName === selectedCohort

      const matchesStatus =
        selectedStatus === 'All statuses' ||
        plan.status === selectedStatus

      return matchesSearch && matchesCohort && matchesStatus
    })
  }, [plans, searchTerm, selectedCohort, selectedStatus])

  const handleClearFilters = () => {
    setSearchTerm('')
    setSelectedCohort('All cohorts')
    setSelectedStatus('All statuses')
  }

  const handleTogglePlan = (planId: string) => {
    setExpandedPlanId((currentId) =>
      currentId === planId ? null : planId,
    )
  }

  const handleRetry = () => {
    setLoading(true)
    setError(null)
    setWarnings([])
    setReloadKey((key) => key + 1)
  }

  const displayError = assignmentId ? error : MISSING_ASSIGNMENT_ERROR
  const isLoading = Boolean(assignmentId) && loading

  return (
    <main className="mentor-learning-plan">
      <header className="mentor-learning-plan__header">
        <div>
          <h1>{title}</h1>
          <p>
            Plan, monitor and manage learning activities across your cohorts.
          </p>
        </div>
      </header>

      {isLoading && (
        <div
          className="learning-plan-loading"
          role="status"
          aria-label="Loading cohort learning plans"
        >
          <SkeletonPlaceholder />
          <SkeletonPlaceholder />
          <SkeletonPlaceholder />
        </div>
      )}

      {!isLoading && displayError && (
        <div className="learning-plan-state">
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="Learning plans could not be loaded."
            subtitle={displayError}
          />

          {assignmentId && (
            <Button kind="tertiary" size="sm" onClick={handleRetry}>
              Try again
            </Button>
          )}
        </div>
      )}

      {!isLoading && !displayError && (
        <>
          {warnings.length > 0 && (
            <div className="learning-plan-state">
              <InlineNotification
                kind="warning"
                lowContrast
                hideCloseButton
                title="Some information is unavailable."
                subtitle={warnings.join(' ')}
              />
              <Button kind="tertiary" size="sm" onClick={handleRetry}>
                Try again
              </Button>
            </div>
          )}

          <LearningPlanSummary plans={plans} />

          <LearningPlanFilters
            searchTerm={searchTerm}
            selectedCohort={selectedCohort}
            selectedStatus={selectedStatus}
            cohortOptions={cohortOptions}
            onSearchChange={setSearchTerm}
            onCohortChange={setSelectedCohort}
            onStatusChange={setSelectedStatus}
            onClear={handleClearFilters}
          />

          <LearningPlanList
            plans={filteredPlans}
            totalPlans={plans.length}
            expandedPlanId={expandedPlanId}
            onTogglePlan={handleTogglePlan}
          />
        </>
      )}
    </main>
  )
}

export default LearningPlanPage
