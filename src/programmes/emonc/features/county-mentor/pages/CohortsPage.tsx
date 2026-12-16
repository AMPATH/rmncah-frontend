
import { useEffect, useState } from 'react'

import {
  Button,
  InlineNotification,
} from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import {
  findCountyAssignmentId,
} from '../services/mentor-account.api.ts'

import {
  countyCohortsApi,
} from '../services/county-cohorts.api.ts'

import type {
  CountyCohortSummaryResponse,
} from '../services/county-cohorts.api.ts'

import '../styles/county-mentor-cohorts.scss'

interface CohortsPageProps {
  title: string
}

interface CohortReportState {
  requestKey: string
  response: CountyCohortSummaryResponse | null
  error: string
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Unable to load the county cohort summary. Please try again.'
}

function formatNumber(value: number): string {
  return value.toLocaleString()
}

function formatPercentage(value: number): string {
  return `${Number(value).toFixed(1)}%`
}

function CohortsPage({ title }: CohortsPageProps) {
  const { state } = useAuth()

  const user =
    state.status === 'signedIn'
      ? state.user
      : null

  const countyPlace = user?.places?.find(
    (item) =>
      item.level === 'COUNTY' &&
      item.roles.some(
        (role) =>
          role.code === 'COUNTY_MENTOR_RH' &&
          role.module === 'EMONC',
      ),
  )

  const countyAssignmentId =
    findCountyAssignmentId(user)

  const hasReportPermission =
    countyPlace?.permissions.includes('emonc.reports.read') ?? false

  const [reportState, setReportState] =
    useState<CohortReportState | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!countyAssignmentId || !hasReportPermission) {
      return
    }

    let cancelled = false

    const assignmentId = countyAssignmentId
    const currentRequestKey = `${assignmentId}:${reloadKey}`

    async function loadSummary() {
      try {
        const response =
          await countyCohortsApi.getSummary(assignmentId)

        if (cancelled) return

        setReportState({
          requestKey: currentRequestKey,
          response,
          error: '',
        })
      } catch (error) {
        if (cancelled) return

        setReportState({
          requestKey: currentRequestKey,
          response: null,
          error: getErrorMessage(error),
        })
      }
    }

    void loadSummary()

    return () => {
      cancelled = true
    }
  }, [
    countyAssignmentId,
    hasReportPermission,
    reloadKey,
  ])

  const requestKey = countyAssignmentId
    ? `${countyAssignmentId}:${reloadKey}`
    : ''

  const currentReport =
    reportState?.requestKey === requestKey
      ? reportState
      : null

  const response = currentReport?.response ?? null
  const summary = response?.summary ?? null
  const loadError = currentReport?.error ?? ''

  const loading =
    Boolean(countyAssignmentId) &&
    hasReportPermission &&
    currentReport === null

  const summaryCards = summary
    ? [
        {
          label: 'Total cohorts',
          value: summary.totalCohorts,
          description: 'Cohorts represented in this county',
        },
        {
          label: 'Active cohorts',
          value: summary.activeCohorts,
          description: 'Currently active cohorts',
        },
        {
          label: 'Completed cohorts',
          value: summary.completedCohorts,
          description: 'Cohorts marked completed',
        },
        {
          label: 'Facilities',
          value: summary.totalFacilities,
          description: 'Facilities represented in cohort reports',
        },
        {
          label: 'Mentees represented',
          value: summary.totalMentees,
          description: 'Mentees included in county cohort reporting',
        },
      ]
    : []

  return (
    <div className="county-cohorts">
      <header className="county-cohorts__header">
        <div>
          <span className="county-cohorts__eyebrow">
            COUNTY OVERSIGHT
          </span>

          <h1>{title}</h1>

          <p>
            Monitor mentorship cohorts across facilities,
            review cohort assignments, and track programme
            training coverage across the county.
          </p>

          {response && (
            <p className="county-cohorts__county">
              {response.county.name}
            </p>
          )}
        </div>
      </header>

      {!countyAssignmentId && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="County assignment unavailable"
          subtitle="Your account does not have an active County Mentor RH assignment for EmONC."
        />
      )}

      {countyAssignmentId && !hasReportPermission && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="Report access required"
          subtitle="Your county assignment does not include permission to read county EmONC reports."
        />
      )}

      {loading && (
        <section
          className="county-cohorts__directory"
          aria-live="polite"
        >
          <div className="county-cohorts__directory-header">
            <div>
              <h2>County cohort summary</h2>
              <p>Loading the latest county report...</p>
            </div>
          </div>
        </section>
      )}

      {loadError && (
        <div>
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="Unable to load cohort summary"
            subtitle={loadError}
          />

          <Button
            kind="tertiary"
            size="sm"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            Retry
          </Button>
        </div>
      )}

      {summary && (
        <>
          <section
            className="county-cohort-summary"
            aria-label="County cohort summary"
          >
            {summaryCards.map((card) => (
              <article
                className="county-cohort-summary__card"
                key={card.label}
              >
                <span>{card.label}</span>
                <strong>{formatNumber(card.value)}</strong>
                <small>{card.description}</small>
              </article>
            ))}
          </section>

          <section
            className="county-cohorts__directory"
            aria-labelledby="county-cohorts-directory-heading"
          >
            <div className="county-cohorts__directory-header">
              <div>
                <h2 id="county-cohorts-directory-heading">
                  Cohort directory
                </h2>

                <p>
                  County cohort reporting summary and training coverage.
                </p>
              </div>

              <Button
                kind="tertiary"
                size="sm"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                Refresh report
              </Button>
            </div>

            <div className="county-cohort-summary">
              <article className="county-cohort-summary__card">
                <span>Average progress</span>
                <strong>
                  {formatPercentage(
                    summary.averageProgressPercentage,
                  )}
                </strong>
                <small>Reported county cohort progress</small>
              </article>

              <article className="county-cohort-summary__card">
                <span>Active facilities</span>
                <strong>
                  {formatNumber(summary.activeFacilities)}
                </strong>
                <small>Facilities marked active in the report</small>
              </article>

              <article className="county-cohort-summary__card">
                <span>Active mentees</span>
                <strong>
                  {formatNumber(summary.activeMentees)}
                </strong>
                <small>Active mentees in county cohort reporting</small>
              </article>

              <article className="county-cohort-summary__card">
                <span>Assessment attempts</span>
                <strong>
                  {formatNumber(summary.totalAssessmentAttempts)}
                </strong>
                <small>Attempts included in the report</small>
              </article>

              <article className="county-cohort-summary__card">
                <span>Passed attempts</span>
                <strong>
                  {formatNumber(summary.passedAttempts)}
                </strong>
                <small>
                  {formatNumber(summary.failedAttempts)} failed attempts
                </small>
              </article>
            </div>

            <div
              className="county-cohort-table__empty"
              role="status"
              aria-live="polite"
            >
              <strong>
                Cohort records are not yet available in this view
              </strong>

              <p>
                The county report provides the summary above, but
                the backend does not currently expose a
                county-scoped cohort directory or review endpoint.
              </p>

              <p>
                Individual cohort details, mentor assignments,
                membership lists, and review actions will appear
                once the authorized county cohort API is available.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default CohortsPage
