
import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import AssessmentSummary from '../components/assessments/AssessmentSummary'
import AssessmentFilters from '../components/assessments/AssessmentFilters'
import AssessmentTable from '../components/assessments/AssessmentTable'
import AssessmentDetails from '../components/assessments/AssessmentDetails'

import {
  findMentorAssignmentId,
} from '../services/mentor-cohort.service'

import {
  getMentorMenteeProgress,
  type MentorMenteeProgress,
} from '../services/mentor-mentee-progress.service'

import '../styles/mentor-assessments.scss'

interface AssessmentsPageProps {
  title: string
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Unable to load mentee learning progress. Please try again later.'
}

function AssessmentsPage({ title }: AssessmentsPageProps) {
  const { state } = useAuth()

  const user = state.status === 'signedIn' ? state.user : null

  const assignmentId = findMentorAssignmentId(user)

  const [assessments, setAssessments] =
    useState<MentorMenteeProgress[] | null>(null)

  const [loading, setLoading] = useState(Boolean(assignmentId))
  const [error, setError] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCohort, setSelectedCohort] = useState('All cohorts')
  const [selectedStatus, setSelectedStatus] = useState('All statuses')

  const [selectedAssessmentId, setSelectedAssessmentId] =
    useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadProgress() {
      if (!assignmentId) {
        setAssessments(null)
        setError(
          'Your account does not have an active EmONC mentor facility assignment. Learning progress cannot be loaded.',
        )
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const data = await getMentorMenteeProgress(assignmentId)

        if (active) {
          setAssessments(data)
          setError(null)
        }
      } catch (requestError: unknown) {
        if (active) {
          setAssessments(null)
          setError(getErrorMessage(requestError))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadProgress()

    return () => {
      active = false
    }
  }, [assignmentId])

  const availableAssessments = useMemo(
    () => assessments ?? [],
    [assessments],
  )

  const cohortOptions = useMemo(
    () =>
      [
        ...new Set(
          availableAssessments.flatMap(
            (assessment) => assessment.cohortNames,
          ),
        ),
      ].filter(Boolean),
    [availableAssessments],
  )

  const filteredAssessments = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()

    return availableAssessments.filter((assessment) => {
      const matchesSearch =
        query === '' ||
        assessment.menteeName.toLowerCase().includes(query) ||
        assessment.email.toLowerCase().includes(query) ||
        assessment.cohortName.toLowerCase().includes(query) ||
        (assessment.facility ?? '').toLowerCase().includes(query)

      const matchesCohort =
        selectedCohort === 'All cohorts' ||
        assessment.cohortNames.includes(selectedCohort)

      const matchesStatus =
        selectedStatus === 'All statuses' ||
        assessment.status === selectedStatus

      return matchesSearch && matchesCohort && matchesStatus
    })
  }, [
    availableAssessments,
    searchTerm,
    selectedCohort,
    selectedStatus,
  ])

  const selectedAssessment = useMemo(
    () =>
      availableAssessments.find(
        (assessment) => assessment.id === selectedAssessmentId,
      ) ?? null,
    [availableAssessments, selectedAssessmentId],
  )

  function handleClearFilters() {
    setSearchTerm('')
    setSelectedCohort('All cohorts')
    setSelectedStatus('All statuses')
  }

  function handleView(assessment: MentorMenteeProgress) {
    setSelectedAssessmentId(assessment.id)
  }

  function handleCloseDetails() {
    setSelectedAssessmentId(null)
  }

  return (
    <main className="mentor-assessments">
      <header className="mentor-assessments__header">
        <div>
          <h1>{title}</h1>
          <p>
            Monitor learning progress for mentees across your assigned
            cohorts.
          </p>
        </div>
      </header>

      <AssessmentSummary assessments={assessments} />

      <section className="mentor-assessments__directory">
        <div className="mentor-assessments__section-heading">
          <div>
            <h2>Mentee learning progress</h2>
            <p>
              Review individual mentee progress records across your
              assigned cohorts.
            </p>
          </div>

          <span>
            {assessments === null
              ? '—'
              : `${filteredAssessments.length} ${
                  filteredAssessments.length === 1
                    ? 'record'
                    : 'records'
                }`}
          </span>
        </div>

        <AssessmentFilters
          searchTerm={searchTerm}
          selectedCohort={selectedCohort}
          selectedStatus={selectedStatus}
          cohortOptions={cohortOptions}
          onSearchChange={setSearchTerm}
          onCohortChange={setSelectedCohort}
          onStatusChange={setSelectedStatus}
          onClear={handleClearFilters}
        />

        {loading ? (
          <div className="assessment-empty">
            <p>Loading mentee learning progress...</p>
          </div>
        ) : error ? (
          <div className="assessment-empty" role="alert">
            <h3>Unable to load mentee progress</h3>
            <p>{error}</p>
          </div>
        ) : assessments?.length === 0 ? (
          <div className="assessment-empty">
            <h3>No mentees found</h3>
            <p>
              There are currently no mentees assigned to your cohorts.
            </p>
          </div>
        ) : (
          <AssessmentTable
            assessments={filteredAssessments}
            onView={handleView}
          />
        )}
      </section>

      {selectedAssessment && (
        <div
          className="assessment-overlay"
          role="presentation"
          onClick={handleCloseDetails}
        >
          <div
            className="assessment-overlay__panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedAssessment.menteeName} learning progress`}
            onClick={(event) => event.stopPropagation()}
          >
            <AssessmentDetails
              assessment={selectedAssessment}
              onClose={handleCloseDetails}
            />
          </div>
        </div>
      )}
    </main>
  )
}

export default AssessmentsPage
