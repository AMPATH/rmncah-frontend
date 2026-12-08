
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@carbon/react'

import LearningPlanSummary from '../components/learning-plan/LearningPlanSummary'
import LearningPlanFilters from '../components/learning-plan/LearningPlanFilters'
import LearningPlanList from '../components/learning-plan/LearningPlanList'

import { getMentorLearningPlans } from '../services/mentor-learning-plan.service'

import type { MentorApiLearningPlan } from '../types/mentor.types'

import '../styles/mentor-learning-plan.scss'

interface LearningPlanPageProps {
  title: string
}

function LearningPlanPage({ title }: LearningPlanPageProps) {
  const [plans, setPlans] = useState<MentorApiLearningPlan[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCohort, setSelectedCohort] = useState('All cohorts')
  const [selectedStatus, setSelectedStatus] = useState('All statuses')
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    getMentorLearningPlans()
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
  }, [reloadKey])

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
        plan.facility.toLowerCase().includes(normalizedSearch)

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

      {loading && (
        <div className="learning-plan-state" role="status">
          Loading cohort learning plans…
        </div>
      )}

      {!loading && error && (
        <div
          className="learning-plan-state learning-plan-state--error"
          role="alert"
        >
          <div>
            <strong>Unable to load learning plans</strong>
            <p>{error}</p>
          </div>

          <Button
            kind="secondary"
            size="sm"
            onClick={handleRetry}
          >
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && (
        <>
          {warnings.length > 0 && (
            <div
              className="learning-plan-state learning-plan-state--warning"
              role="status"
            >
              <strong>Some information is unavailable</strong>
              <ul>
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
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
            expandedPlanId={expandedPlanId}
            onTogglePlan={handleTogglePlan}
          />
        </>
      )}
    </main>
  )
}

export default LearningPlanPage
