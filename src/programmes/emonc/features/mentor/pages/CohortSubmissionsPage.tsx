
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import CohortSubmissionSummary from '../components/cohort-submissions/CohortSubmissionSummary'
import CohortSubmissionFilters from '../components/cohort-submissions/CohortSubmissionFilters'
import CohortSubmissionTable from '../components/cohort-submissions/CohortSubmissionTable'
import CohortSubmissionDetails from '../components/cohort-submissions/CohortSubmissionDetails'

import { findMentorAssignmentId } from '../services/mentor-cohort.service'

import {
  getMentorCohortReport,
  getMentorCohortReports,
} from '../services/mentor-cohort-report.service'

import type {
  MentorCohortReport,
  MentorCohortReportsResponse,
} from '../services/mentor-cohort-report.service'

import type {
  CohortReportStatus,
} from '../components/cohort-submissions/CohortSubmissionFilters'

import ReportDownloads from '../../../components/workflow/ReportDownloads'
import '../styles/mentor-cohort-submissions.scss'

interface CohortSubmissionsPageProps {
  title: string
}

function getErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error ? error.message : fallback
}

function CohortSubmissionsPage({
  title,
}: CohortSubmissionsPageProps) {
  const { state } = useAuth()

  const user = state.status === 'signedIn' ? state.user : null
  const assignmentId = findMentorAssignmentId(user)

  const [reportsResponse, setReportsResponse] =
    useState<MentorCohortReportsResponse | null>(null)

  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [listRetryCount, setListRetryCount] = useState(0)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] =
    useState<CohortReportStatus>('All')

  const [selectedCohortId, setSelectedCohortId] =
    useState<string | null>(null)

  const [selectedReport, setSelectedReport] =
    useState<MentorCohortReport | null>(null)

  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [detailRetryCount, setDetailRetryCount] = useState(0)

  useEffect(() => {
    if (!assignmentId) return

    let cancelled = false

    getMentorCohortReports(assignmentId)
      .then((response) => {
        if (!cancelled) {
          setReportsResponse(response)
          setListError(null)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setListError(
            getErrorMessage(
              error,
              'Unable to load cohort reports. Please try again.',
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setListLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [assignmentId, listRetryCount])

  useEffect(() => {
    if (!selectedCohortId || !assignmentId) return

    let cancelled = false

    getMentorCohortReport(selectedCohortId, assignmentId)
      .then((report) => {
        if (!cancelled) {
          setSelectedReport(report)
          setDetailError(null)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDetailError(
            getErrorMessage(
              error,
              'Unable to load this cohort report. Please try again.',
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [selectedCohortId, assignmentId, detailRetryCount])

const reports = useMemo(
  () => reportsResponse?.cohorts ?? [],
  [reportsResponse],
)

  const filteredReports = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return reports.filter(({ cohort }) => {
      const matchesSearch = cohort.name
        .toLowerCase()
        .includes(normalizedSearch)

      const matchesStatus =
        selectedStatus === 'All' ||
        cohort.status === selectedStatus

      return matchesSearch && matchesStatus
    })
  }, [reports, searchTerm, selectedStatus])

  const isListLoading = Boolean(assignmentId) && listLoading

  function handleViewReport(cohortId: string) {
    setSelectedReport(null)
    setDetailError(null)
    setDetailLoading(true)
    setDetailRetryCount(0)
    setSelectedCohortId(cohortId)
  }

  function handleBack() {
    setSelectedCohortId(null)
    setSelectedReport(null)
    setDetailError(null)
    setDetailLoading(false)
  }

  function handleListRetry() {
    setListError(null)
    setListLoading(true)
    setReportsResponse(null)
    setListRetryCount((current) => current + 1)
  }

  function handleDetailRetry() {
    setDetailError(null)
    setSelectedReport(null)
    setDetailLoading(true)
    setDetailRetryCount((current) => current + 1)
  }

  function renderAssignmentError() {
    return (
      <section
        className="cohort-report-state cohort-report-state--error"
        role="alert"
      >
        <h3>Mentor assignment unavailable</h3>
        <p>
          Your account does not currently have an available EmONC
          Mentor organizational assignment. Cohort reports cannot
          be retrieved without this assignment.
        </p>
        <p>
          Please contact your administrator to verify your Mentor
          facility assignment.
        </p>
      </section>
    )
  }

  function renderDetailContent() {
    if (detailLoading) {
      return (
        <div className="cohort-report-state" role="status" aria-live="polite">
          <p>Loading cohort report...</p>
        </div>
      )
    }

    if (detailError) {
      return (
        <section
          className="cohort-report-state cohort-report-state--error"
          role="alert"
        >
          <h3>Unable to load cohort report</h3>
          <p>{detailError}</p>

          <div>
            <Button kind="secondary" onClick={handleBack}>
              Back to reports
            </Button>

            <Button kind="primary" onClick={handleDetailRetry}>
              Try again
            </Button>
          </div>
        </section>
      )
    }

    if (selectedReport) {
      return (
        <CohortSubmissionDetails
          report={selectedReport}
          onBack={handleBack}
        />
      )
    }

    return null
  }

  function renderListContent() {
    if (isListLoading) {
      return (
        <div className="cohort-report-state" role="status" aria-live="polite">
          <p>Loading cohort reports...</p>
        </div>
      )
    }

    if (listError) {
      return (
        <section
          className="cohort-report-state cohort-report-state--error"
          role="alert"
        >
          <h3>Unable to load cohort reports</h3>
          <p>{listError}</p>

          <Button kind="primary" onClick={handleListRetry}>
            Try again
          </Button>
        </section>
      )
    }

    if (!reportsResponse) {
      return null
    }

    return (
      <>
        <CohortSubmissionSummary
          summary={reportsResponse.summary}
        />

        <section className="cohort-submission-workspace">
          <div className="cohort-submission-workspace__header">
            <div>
              <h2>Cohort reports</h2>
              <p>
                Review cohort participation, learning progress,
                and assessment activity.
              </p>
            </div>

            <span className="submission-record-count">
              {filteredReports.length}{' '}
              {filteredReports.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <CohortSubmissionFilters
            searchTerm={searchTerm}
            selectedStatus={selectedStatus}
            onSearchChange={setSearchTerm}
            onStatusChange={setSelectedStatus}
          />

          {reports.length === 0 ? (
            <div className="cohort-submission-empty">
              <h3>No cohort reports available</h3>
              <p>
                There are currently no cohort reports available
                for your account.
              </p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="cohort-submission-empty">
              <h3>No matching cohorts</h3>
              <p>
                No cohort reports match your search or selected status.
                Try changing your filters.
              </p>

              <Button
                kind="ghost"
                onClick={() => {
                  setSearchTerm('')
                  setSelectedStatus('All')
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <CohortSubmissionTable
              reports={filteredReports}
              onView={handleViewReport}
            />
          )}
        </section>
      </>
    )
  }

  return (
    <div className="mentor-cohort-submissions-page">
      <div className="mentor-cohort-submissions-header">
        <div>
          <p className="mentor-page-eyebrow">MENTOR WORKSPACE</p>
          <h1>{title}</h1>
          <p>
            View cohort participation, learning progress, and assessment
            activity across your assigned cohorts.
          </p>
        </div>

        {assignmentId && (
          <ReportDownloads
            assignmentId={assignmentId}
            fileName={selectedCohortId ? 'emonc-cohort-report' : 'emonc-cohort-reports'}
            label={selectedCohortId ? 'This cohort as' : 'All cohorts as'}
            paths={
              selectedCohortId
                ? {
                    pdf: `/emonc/reports/mentor/cohorts/${encodeURIComponent(selectedCohortId)}/pdf`,
                    xlsx: `/emonc/reports/mentor/cohorts/${encodeURIComponent(selectedCohortId)}/export`,
                  }
                : {
                    pdf: '/emonc/reports/mentor/cohorts/pdf',
                    xlsx: '/emonc/reports/mentor/cohorts/export',
                  }
            }
          />
        )}
      </div>

      {!assignmentId ? (
        renderAssignmentError()
      ) : selectedCohortId ? (
        renderDetailContent()
      ) : (
        renderListContent()
      )}
    </div>
  )
}

export default CohortSubmissionsPage
