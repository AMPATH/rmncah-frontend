
import { useEffect, useState } from 'react'

import {
  Button,
  InlineNotification,
} from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import {
  findCountyAssignmentId,
} from '../services/mentor-account.api'

import {
  countyCohortsApi,
} from '../services/county-cohorts.api'

import {
  countyMentorsApi,
} from '../services/county-mentors.api'

import {
  countyMenteesApi,
} from '../services/county-mentees.api'

import {
  countyFacilitiesApi,
} from '../services/county-facilities.api'

import type {
  CountyCohortSummaryResponse,
} from '../services/county-cohorts.api'

import type {
  CountyMentorsResponse,
} from '../services/county-mentors.api'

import type {
  CountyMenteesResponse,
} from '../services/county-mentees.api'

import type {
  CountyFacilitiesResponse,
} from '../services/county-facilities.api'

import ReportDownloads from '../../../components/workflow/ReportDownloads'
import FeedbackChallengesReport from '../../../components/workflow/FeedbackChallengesReport'

import '../styles/county-mentor-reports.scss'

interface ReportsPageProps {
  title: string
}

interface ReportLoad<T> {
  requestKey: string
  data: T | null
  error: string
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'The report could not be loaded. Please try again.'
}

function formatNumber(value: number | null | undefined): string {
  return typeof value === 'number'
    ? value.toLocaleString()
    : '—'
}

function formatPercentage(value: number | null | undefined): string {
  return typeof value === 'number'
    ? `${value.toFixed(1)}%`
    : '—'
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString()
}

function CountyReportsPage({ title }: ReportsPageProps) {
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

  const countyAssignmentId = findCountyAssignmentId(user)

  const hasReportPermission =
    countyPlace?.permissions.includes('emonc.reports.read') ?? false

  const [reloadKey, setReloadKey] = useState(0)

  const [summaryState, setSummaryState] =
    useState<ReportLoad<CountyCohortSummaryResponse> | null>(null)

  const [mentorsState, setMentorsState] =
    useState<ReportLoad<CountyMentorsResponse> | null>(null)

  const [menteesState, setMenteesState] =
    useState<ReportLoad<CountyMenteesResponse> | null>(null)

  const [facilitiesState, setFacilitiesState] =
    useState<ReportLoad<CountyFacilitiesResponse> | null>(null)

  useEffect(() => {
    if (!countyAssignmentId || !hasReportPermission) {
      return
    }

    let cancelled = false

    const assignmentId = countyAssignmentId
    const requestKey = `${assignmentId}:${reloadKey}`

    void countyCohortsApi.getSummary(assignmentId)
      .then((data) => {
        if (cancelled) return

        setSummaryState({
          requestKey,
          data,
          error: '',
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return

        setSummaryState({
          requestKey,
          data: null,
          error: getErrorMessage(error),
        })
      })

    void countyMentorsApi.getMentors(assignmentId)
      .then((data) => {
        if (cancelled) return

        setMentorsState({
          requestKey,
          data,
          error: '',
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return

        setMentorsState({
          requestKey,
          data: null,
          error: getErrorMessage(error),
        })
      })

    void countyMenteesApi.getMentees(assignmentId)
      .then((data) => {
        if (cancelled) return

        setMenteesState({
          requestKey,
          data,
          error: '',
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return

        setMenteesState({
          requestKey,
          data: null,
          error: getErrorMessage(error),
        })
      })

    void countyFacilitiesApi.getFacilities(assignmentId)
      .then((data) => {
        if (cancelled) return

        setFacilitiesState({
          requestKey,
          data,
          error: '',
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return

        setFacilitiesState({
          requestKey,
          data: null,
          error: getErrorMessage(error),
        })
      })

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

  const summaryReport =
    summaryState?.requestKey === requestKey
      ? summaryState
      : null

  const mentorsReport =
    mentorsState?.requestKey === requestKey
      ? mentorsState
      : null

  const menteesReport =
    menteesState?.requestKey === requestKey
      ? menteesState
      : null

  const facilitiesReport =
    facilitiesState?.requestKey === requestKey
      ? facilitiesState
      : null

  const summary = summaryReport?.data?.summary ?? null
  const countyName =
    summaryReport?.data?.county.name ??
    mentorsReport?.data?.county.name ??
    menteesReport?.data?.county.name ??
    facilitiesReport?.data?.county.name ??
    ''

  const sections = [
    {
      label: 'County summary',
      loading: Boolean(countyAssignmentId && hasReportPermission && !summaryReport),
      error: summaryReport?.error ?? '',
      empty: false,
    },
    {
      label: 'Mentor report',
      loading: Boolean(countyAssignmentId && hasReportPermission && !mentorsReport),
      error: mentorsReport?.error ?? '',
      empty: mentorsReport?.data?.mentors.length === 0,
    },
    {
      label: 'Mentee report',
      loading: Boolean(countyAssignmentId && hasReportPermission && !menteesReport),
      error: menteesReport?.error ?? '',
      empty: menteesReport?.data?.mentees.length === 0,
    },
    {
      label: 'Facility report',
      loading: Boolean(countyAssignmentId && hasReportPermission && !facilitiesReport),
      error: facilitiesReport?.error ?? '',
      empty: facilitiesReport?.data?.facilities.length === 0,
    },
  ]

  const hasPendingReports = sections.some((section) => section.loading)

  const summaryCards = summary
    ? [
        {
          label: 'Total cohorts',
          value: summary.totalCohorts,
        },
        {
          label: 'Active mentors',
          value: summary.totalMentors,
        },
        {
          label: 'Total mentees',
          value: summary.totalMentees,
        },
        {
          label: 'Facilities',
          value: summary.totalFacilities,
        },
        {
          label: 'Average progress',
          value: formatPercentage(summary.averageProgressPercentage),
        },
        {
          label: 'Assessment attempts',
          value: summary.totalAssessmentAttempts,
        },
        {
          label: 'Passed attempts',
          value: summary.passedAttempts,
        },
        {
          label: 'Failed attempts',
          value: summary.failedAttempts,
        },
      ]
    : []

  return (
    <main className="county-reports">
      <header className="county-reports__header">
        <div>
          <span className="county-reports__eyebrow">
            COUNTY OVERSIGHT
          </span>

          <h1>{title}</h1>

          <p>
            Review county mentorship coverage, mentor and mentee
            participation, facility performance, and assessment outcomes.
          </p>

          {countyName && (
            <p className="county-reports__county">
              {countyName}
            </p>
          )}
        </div>

        {countyAssignmentId && hasReportPermission && (
          <div className="county-reports__header-actions">
            <ReportDownloads
              assignmentId={countyAssignmentId}
              fileName="emonc-county-report"
              paths={{
                pdf: '/emonc/reports/county/pdf',
                xlsx: '/emonc/reports/county/export',
              }}
            />

            <Button
              kind="tertiary"
              size="sm"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={hasPendingReports}
            >
              Refresh reports
            </Button>
          </div>
        )}
      </header>

      {!countyAssignmentId && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="County assignment unavailable"
          subtitle="Your account does not have an active EmONC County Mentor RH assignment."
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

      {countyAssignmentId && hasReportPermission && (
        <>
          <section
            className="county-reports__section"
            aria-labelledby="county-reports-summary-heading"
          >
            <div className="county-reports__section-heading">
              <div>
                <span className="county-reports__section-index">
                  01 / COUNTY PERFORMANCE
                </span>
                <h2 id="county-reports-summary-heading">
                  County summary
                </h2>
                <p>
                  Aggregate programme performance returned by the county report.
                </p>
              </div>
            </div>

            {summaryReport?.error && (
              <InlineNotification
                kind="error"
                lowContrast
                hideCloseButton
                title="Unable to load county summary"
                subtitle={summaryReport.error}
              />
            )}

            {summaryReport === null && (
              <p className="county-reports__loading" role="status">
                Loading county summary...
              </p>
            )}

            {summary && (
              <div className="county-reports__metrics">
                {summaryCards.map((card) => (
                  <article
                    className="county-reports__metric"
                    key={card.label}
                  >
                    <span>{card.label}</span>
                    <strong>{formatNumber(
                      typeof card.value === 'number'
                        ? card.value
                        : null,
                    ) === '—'
                      ? card.value
                      : formatNumber(card.value as number)}
                    </strong>
                  </article>
                ))}
              </div>
            )}

            {summaryReport?.data && (
              <p className="county-reports__generated">
                Report generated {formatDate(summaryReport.data.generatedAt)}
              </p>
            )}
          </section>

          <section
            className="county-reports__section"
            aria-labelledby="county-reports-mentors-heading"
          >
            <div className="county-reports__section-heading">
              <div>
                <span className="county-reports__section-index">
                  02 / MENTOR PERFORMANCE
                </span>
                <h2 id="county-reports-mentors-heading">
                  Mentor report
                </h2>
                <p>
                  Cohort coverage, mentee participation, and assessment outcomes by mentor.
                </p>
              </div>
              <span className="county-reports__count">
                {mentorsReport?.data
                  ? `${mentorsReport.data.mentors.length} mentors`
                  : ''}
              </span>
            </div>

            {mentorsReport?.error && (
              <InlineNotification
                kind="error"
                lowContrast
                hideCloseButton
                title="Unable to load mentor report"
                subtitle={mentorsReport.error}
              />
            )}

            {mentorsReport === null && (
              <p className="county-reports__loading" role="status">
                Loading mentor report...
              </p>
            )}

            {mentorsReport?.data && (
              <div className="county-reports__table-wrapper">
                <table className="county-reports__table">
                  <thead>
                    <tr>
                      <th>Mentor</th>
                      <th>Total cohorts</th>
                      <th>Active cohorts</th>
                      <th>Total mentees</th>
                      <th>Active mentees</th>
                      <th>Assessment attempts</th>
                      <th>Passed</th>
                      <th>Failed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mentorsReport.data.mentors.map((item) => (
                      <tr key={item.mentor.id}>
                        <td>
                          <strong>
                            {item.mentor.firstName} {item.mentor.lastName}
                          </strong>
                          <small>{item.mentor.email}</small>
                        </td>
                        <td>{formatNumber(item.totalCohorts)}</td>
                        <td>{formatNumber(item.activeCohorts)}</td>
                        <td>{formatNumber(item.totalMentees)}</td>
                        <td>{formatNumber(item.activeMentees)}</td>
                        <td>{formatNumber(item.totalAssessmentAttempts)}</td>
                        <td>{formatNumber(item.passedAttempts)}</td>
                        <td>{formatNumber(item.failedAttempts)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {mentorsReport.data.mentors.length === 0 && (
                  <p className="county-reports__empty">
                    No mentor report records are currently available.
                  </p>
                )}
              </div>
            )}
          </section>

          <section
            className="county-reports__section"
            aria-labelledby="county-reports-mentees-heading"
          >
            <div className="county-reports__section-heading">
              <div>
                <span className="county-reports__section-index">
                  03 / LEARNER PERFORMANCE
                </span>
                <h2 id="county-reports-mentees-heading">
                  Mentee report
                </h2>
                <p>
                  Mentee cohort membership, facility placement, module progress,
                  and assessment outcomes.
                </p>
              </div>
              <span className="county-reports__count">
                {menteesReport?.data
                  ? `${menteesReport.data.mentees.length} mentees`
                  : ''}
              </span>
            </div>

            {menteesReport?.error && (
              <InlineNotification
                kind="error"
                lowContrast
                hideCloseButton
                title="Unable to load mentee report"
                subtitle={menteesReport.error}
              />
            )}

            {menteesReport === null && (
              <p className="county-reports__loading" role="status">
                Loading mentee report...
              </p>
            )}

            {menteesReport?.data && (
              <div className="county-reports__table-wrapper">
                <table className="county-reports__table">
                  <thead>
                    <tr>
                      <th>Mentee</th>
                      <th>Cohort</th>
                      <th>Facility</th>
                      <th>Membership</th>
                      <th>Modules completed</th>
                      <th>Average progress</th>
                      <th>Assessment attempts</th>
                      <th>Passed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {menteesReport.data.mentees.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.fullName}</strong>
                          <small>{item.email}</small>
                        </td>
                        <td>{item.cohort.name}</td>
                        <td>{item.facility?.name ?? 'Not assigned'}</td>
                        <td>{item.membership.status}</td>
                        <td>
                          {formatNumber(item.summary.completedModules)}
                          {' / '}
                          {formatNumber(item.summary.totalModules)}
                        </td>
                        <td>
                          {formatPercentage(item.summary.averageProgressPercentage)}
                        </td>
                        <td>
                          {formatNumber(item.summary.totalAssessmentAttempts)}
                        </td>
                        <td>
                          {formatNumber(item.summary.passedAttempts)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {menteesReport.data.mentees.length === 0 && (
                  <p className="county-reports__empty">
                    No mentee report records are currently available.
                  </p>
                )}
              </div>
            )}
          </section>

          <section
            className="county-reports__section"
            aria-labelledby="county-reports-facilities-heading"
          >
            <div className="county-reports__section-heading">
              <div>
                <span className="county-reports__section-index">
                  04 / FACILITY PERFORMANCE
                </span>
                <h2 id="county-reports-facilities-heading">
                  Facility report
                </h2>
                <p>
                  Cohort and mentee coverage, learning progress, and assessment
                  results by facility.
                </p>
              </div>
              <span className="county-reports__count">
                {facilitiesReport?.data
                  ? `${facilitiesReport.data.facilities.length} facilities`
                  : ''}
              </span>
            </div>

            {facilitiesReport?.error && (
              <InlineNotification
                kind="error"
                lowContrast
                hideCloseButton
                title="Unable to load facility report"
                subtitle={facilitiesReport.error}
              />
            )}

            {facilitiesReport === null && (
              <p className="county-reports__loading" role="status">
                Loading facility report...
              </p>
            )}

            {facilitiesReport?.data && (
              <div className="county-reports__table-wrapper">
                <table className="county-reports__table">
                  <thead>
                    <tr>
                      <th>Facility</th>
                      <th>MFL code</th>
                      <th>Level</th>
                      <th>Total cohorts</th>
                      <th>Total mentees</th>
                      <th>Average progress</th>
                      <th>Assessment attempts</th>
                      <th>Passed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {facilitiesReport.data.facilities.map((item) => (
                      <tr key={item.facility.id}>
                        <td>
                          <strong>{item.facility.name}</strong>
                          <small>
                            {item.facility.isActive ? 'Active facility' : 'Inactive facility'}
                          </small>
                        </td>
                        <td>{item.facility.mflCode ?? '—'}</td>
                        <td>{item.facility.level ?? '—'}</td>
                        <td>{formatNumber(item.totalCohorts)}</td>
                        <td>{formatNumber(item.totalMentees)}</td>
                        <td>{formatPercentage(item.averageProgressPercentage)}</td>
                        <td>{formatNumber(item.totalAssessmentAttempts)}</td>
                        <td>{formatNumber(item.passedAttempts)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {facilitiesReport.data.facilities.length === 0 && (
                  <p className="county-reports__empty">
                    No facility report records are currently available.
                  </p>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {countyAssignmentId && hasReportPermission && (
        <FeedbackChallengesReport assignmentId={countyAssignmentId} />
      )}
    </main>
  )
}

export default CountyReportsPage
