
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@carbon/react'

import type { AuthUser } from '../../../../../app/auth/services/authApi'

import {
  downloadProgramLeadReport,
  getProgramLeadReportDashboard,
  getProgramLeadCountyReport,
  getProgramLeadModuleReport,
  getProgramLeadFeedbackChallengesReport,
  type ProgramDashboardReport,
  type ProgramCountyReport,
  type ProgramModuleReport,
  type ProgramFeedbackChallengesReport,
  type ReportBreakdown,
  type ReportDateFilters,
} from '../services/program-lead-reports.service'

import '../styles/program-lead-reports.scss'

type ReportTab = 'performance' | 'feedback' | 'challenges'
type ExportFormat = 'pdf' | 'xlsx'

interface LoadError {
  performance: string | null
  insights: string | null
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }

  return new Intl.NumberFormat().format(value)
}

function formatPercentage(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }

  return `${value.toFixed(1)}%`
}

function formatDate(value: string | undefined): string {
  if (!value) return 'Not available'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Not available'

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'The report could not be loaded. Please try again.'
}

function getBreakdownLabel(item: ReportBreakdown): string {
  return (
    item.status ??
    item.category ??
    item.priority ??
    item.county ??
    item.facility ??
    item.cohortId ??
    item.module ??
    'Unspecified'
  )
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail?: string
}) {
  return (
    <article className="reports-metric">
      <span className="reports-metric__label">{label}</span>
      <strong className="reports-metric__value">{value}</strong>
      {detail && <span className="reports-metric__detail">{detail}</span>}
    </article>
  )
}

function BreakdownPanel({
  title,
  description,
  items,
}: {
  title: string
  description?: string
  items: ReportBreakdown[]
}) {
  const maximum = Math.max(1, ...items.map((item) => item.count))

  return (
    <section className="reports-panel">
      <div className="reports-panel__header">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="reports-empty">No breakdown data is available.</p>
      ) : (
        <div className="reports-breakdown">
          {items.map((item, index) => (
            <div
              className="reports-breakdown__item"
              key={`${getBreakdownLabel(item)}-${index}`}
            >
              <div className="reports-breakdown__meta">
                <span title={getBreakdownLabel(item)}>
                  {getBreakdownLabel(item)}
                </span>
                <strong>{formatNumber(item.count)}</strong>
              </div>
              <div
                className="reports-breakdown__track"
                role="img"
                aria-label={`${getBreakdownLabel(item)}: ${item.count}`}
              >
                <span
                  style={{
                    width: `${Math.max(0, (item.count / maximum) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function TrendPanel({
  title,
  items,
}: {
  title: string
  items: Array<{ date: string; count: number }>
}) {
  return (
    <section className="reports-panel">
      <div className="reports-panel__header">
        <div>
          <h2>{title}</h2>
          <p>Recorded activity over the selected reporting period</p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="reports-empty">No trend data is available.</p>
      ) : (
        <div className="reports-trend">
          {items.map((item) => (
            <div className="reports-trend__row" key={item.date}>
              <span>{item.date}</span>
              <strong>{formatNumber(item.count)}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function ReportsPage({
  title,
  user,
}: {
  title: string
  user: AuthUser | null
}) {
  const assignmentId =
    user?.places?.find((place) =>
      place.roles.some(
        (role) => role.code === 'PROGRAM_LEAD' && role.module === 'EMONC',
      ),
    )?.organizationAssignmentId ?? null

  const [activeTab, setActiveTab] = useState<ReportTab>('performance')

  const [dashboard, setDashboard] =
    useState<ProgramDashboardReport | null>(null)
  const [counties, setCounties] = useState<ProgramCountyReport[]>([])
  const [modules, setModules] = useState<ProgramModuleReport[]>([])
  const [insights, setInsights] =
    useState<ProgramFeedbackChallengesReport | null>(null)

  const [loadingPerformance, setLoadingPerformance] = useState(true)
  const [loadingInsights, setLoadingInsights] = useState(true)
  const [errors, setErrors] = useState<LoadError>({
    performance: null,
    insights: null,
  })

  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [appliedFilters, setAppliedFilters] = useState<ReportDateFilters>({})

  const [exporting, setExporting] = useState<ExportFormat | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const loadReports = useCallback(async () => {
    if (!assignmentId) {
      setDashboard(null)
      setCounties([])
      setModules([])
      setInsights(null)

      setErrors({
        performance:
          'No EmONC Program Lead organization assignment was found for your account. Reports cannot be loaded.',
        insights:
          'No EmONC Program Lead organization assignment was found for your account. Reports cannot be loaded.',
      })

      setLoadingPerformance(false)
      setLoadingInsights(false)
      return
    }

    setLoadingPerformance(true)
    setLoadingInsights(true)
    setErrors({ performance: null, insights: null })

    const performanceResults = await Promise.allSettled([
      getProgramLeadReportDashboard(assignmentId),
      getProgramLeadCountyReport(assignmentId),
      getProgramLeadModuleReport(assignmentId),
    ])

    const [dashboardResult, countiesResult, modulesResult] =
      performanceResults

    if (dashboardResult.status === 'fulfilled') {
      setDashboard(dashboardResult.value)
    } else {
      setDashboard(null)
    }

    if (countiesResult.status === 'fulfilled') {
      setCounties(countiesResult.value.counties ?? [])
    } else {
      setCounties([])
    }

    if (modulesResult.status === 'fulfilled') {
      setModules(modulesResult.value.modules ?? [])
    } else {
      setModules([])
    }

    const performanceFailure = performanceResults.find(
      (result) => result.status === 'rejected',
    )

    if (performanceFailure?.status === 'rejected') {
      setErrors((current) => ({
        ...current,
        performance: getErrorMessage(performanceFailure.reason),
      }))
    }

    setLoadingPerformance(false)

    try {
      const result = await getProgramLeadFeedbackChallengesReport(
        assignmentId,
        appliedFilters,
      )
      setInsights(result)
    } catch (error) {
      setInsights(null)
      setErrors((current) => ({
        ...current,
        insights: getErrorMessage(error),
      }))
    } finally {
      setLoadingInsights(false)
    }
  }, [assignmentId, appliedFilters])

  useEffect(() => {
    void loadReports()
  }, [loadReports, refreshKey])

  const handleApplyFilters = () => {
    if (startDate && endDate && startDate > endDate) {
      setErrors((current) => ({
        ...current,
        insights:
          'The start date must be earlier than or equal to the end date.',
      }))
      return
    }

    setAppliedFilters({
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    })
  }

  const handleClearFilters = () => {
    setStartDate('')
    setEndDate('')
    setAppliedFilters({})
  }

  const handleExport = async (format: ExportFormat) => {
    if (!assignmentId) {
      setExportError(
        'No EmONC Program Lead organization assignment was found. The report cannot be exported.',
      )
      return
    }

    setExporting(format)
    setExportError(null)

    try {
      const reportType =
        activeTab === 'performance' ? 'performance' : 'feedback-challenges'

      const result = await downloadProgramLeadReport(
        reportType,
        format,
        assignmentId,
        appliedFilters,
      )

      const url = URL.createObjectURL(result.blob)
      const anchor = document.createElement('a')

      anchor.href = url
      anchor.download = result.fileName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()

      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setExportError(getErrorMessage(error))
    } finally {
      setExporting(null)
    }
  }

  const summary = dashboard?.summary
  const feedback = insights?.feedback
  const challenges = insights?.challenges
  const actions = insights?.challengeActions

  const generatedAt =
    activeTab === 'performance'
      ? dashboard?.generatedAt
      : insights?.generatedAt

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'performance', label: 'Programme Performance' },
    { id: 'feedback', label: 'Feedback' },
    { id: 'challenges', label: 'Challenges & Actions' },
  ]

  return (
    <main className="program-reports">
      <header className="program-reports__header">
        <div>
          <span className="program-reports__eyebrow">
            PROGRAMME OVERSIGHT
          </span>
          <h1>{title}</h1>
          <p>
            Monitor programme performance, feedback, challenges and
            follow-up actions across EmONC.
          </p>
        </div>

        <div className="program-reports__header-actions">
          <Button
            kind="tertiary"
            size="md"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={
              loadingPerformance ||
              loadingInsights ||
              !assignmentId
            }
          >
            Refresh
          </Button>
          <Button
            kind="primary"
            size="md"
            onClick={() => void handleExport('pdf')}
            disabled={exporting !== null || !assignmentId}
          >
            {exporting === 'pdf' ? 'Preparing PDF…' : 'Export PDF'}
          </Button>
          <Button
            kind="secondary"
            size="md"
            onClick={() => void handleExport('xlsx')}
            disabled={exporting !== null || !assignmentId}
          >
            {exporting === 'xlsx' ? 'Preparing Excel…' : 'Export Excel'}
          </Button>
        </div>
      </header>

      {exportError && (
        <div className="program-reports__alert" role="alert">
          <span>{exportError}</span>
          <button type="button" onClick={() => setExportError(null)}>
            Dismiss
          </button>
        </div>
      )}

      <nav className="program-reports__tabs" aria-label="Report sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={
              activeTab === tab.id
                ? 'program-reports__tab program-reports__tab--active'
                : 'program-reports__tab'
            }
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab !== 'performance' && (
        <section className="program-reports__filters">
          <div>
            <h2>Reporting period</h2>
            <p>Filter feedback and challenge reports by creation date.</p>
          </div>

          <div className="program-reports__date-fields">
            <label>
              <span>From</span>
              <input
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
            <Button kind="primary" size="md" onClick={handleApplyFilters}>
              Apply
            </Button>
            <Button
              kind="ghost"
              size="md"
              onClick={handleClearFilters}
              disabled={
                !startDate &&
                !endDate &&
                !appliedFilters.startDate &&
                !appliedFilters.endDate
              }
            >
              Clear
            </Button>
          </div>
        </section>
      )}

      {activeTab === 'performance' && (
        <section className="program-reports__content">
          {loadingPerformance ? (
            <p className="reports-state" role="status">
              Loading programme performance…
            </p>
          ) : errors.performance ? (
            <div className="reports-state reports-state--error" role="alert">
              <p>{errors.performance}</p>
              <Button
                kind="tertiary"
                size="sm"
                onClick={() => setRefreshKey((value) => value + 1)}
              >
                Retry
              </Button>
            </div>
          ) : !summary ? (
            <p className="reports-state">
              Programme performance information is not available.
            </p>
          ) : (
            <>
              <div className="reports-section-heading">
                <div>
                  <h2>Programme at a glance</h2>
                  <p>Current programme-wide performance indicators</p>
                </div>
                <span>Generated {formatDate(dashboard?.generatedAt)}</span>
              </div>

              <div className="reports-metrics">
                <MetricCard
                  label="Facilities"
                  value={formatNumber(summary.totalFacilities)}
                  detail={`${formatNumber(summary.totalCounties)} counties`}
                />
                <MetricCard
                  label="Mentors"
                  value={formatNumber(summary.totalMentors)}
                  detail={`${formatNumber(summary.totalCohorts)} cohorts`}
                />
                <MetricCard
                  label="Mentees"
                  value={formatNumber(summary.totalMentees)}
                  detail={`${formatNumber(summary.activeMentees)} active`}
                />
                <MetricCard
                  label="Average progress"
                  value={formatPercentage(summary.averageProgressPercentage)}
                  detail={`${formatNumber(summary.completedMentees)} completed mentees`}
                />
              </div>

              <div className="reports-metrics reports-metrics--secondary">
                <MetricCard
                  label="Training modules"
                  value={formatNumber(summary.totalModules)}
                  detail={`${formatNumber(summary.completedModules)} completed`}
                />
                <MetricCard
                  label="Assessment attempts"
                  value={formatNumber(summary.totalAssessmentAttempts)}
                />
                <MetricCard
                  label="Passed attempts"
                  value={formatNumber(summary.passedAttempts)}
                />
                <MetricCard
                  label="Failed attempts"
                  value={formatNumber(summary.failedAttempts)}
                />
              </div>

              <section className="reports-panel">
                <div className="reports-panel__header">
                  <div>
                    <h2>County performance</h2>
                    <p>Programme participation and progress by county</p>
                  </div>
                  <span>{formatNumber(counties.length)} counties</span>
                </div>

                {counties.length === 0 ? (
                  <p className="reports-empty">
                    No county performance records are available.
                  </p>
                ) : (
                  <div className="reports-table-wrap">
                    <table className="reports-table">
                      <thead>
                        <tr>
                          <th>County</th>
                          <th>Facilities</th>
                          <th>Mentors</th>
                          <th>Mentees</th>
                          <th>Modules completed</th>
                          <th>Avg. progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {counties.map((county) => (
                          <tr key={county.countyId}>
                            <td>
                              <strong>{county.countyName}</strong>
                              {county.countyCode && (
                                <small>{county.countyCode}</small>
                              )}
                            </td>
                            <td>{formatNumber(county.totalFacilities)}</td>
                            <td>{formatNumber(county.totalMentors)}</td>
                            <td>
                              {formatNumber(county.totalMenteeMemberships)}
                            </td>
                            <td>
                              {formatNumber(county.completedModules)} /{' '}
                              {formatNumber(county.totalModules)}
                            </td>
                            <td>
                              {formatPercentage(
                                county.averageProgressPercentage,
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="reports-panel">
                <div className="reports-panel__header">
                  <div>
                    <h2>Module performance</h2>
                    <p>Progress and assessment outcomes by training module</p>
                  </div>
                  <span>{formatNumber(modules.length)} modules</span>
                </div>

                {modules.length === 0 ? (
                  <p className="reports-empty">
                    No module performance records are available.
                  </p>
                ) : (
                  <div className="reports-table-wrap">
                    <table className="reports-table">
                      <thead>
                        <tr>
                          <th>Module</th>
                          <th>Status</th>
                          <th>Completed</th>
                          <th>In progress</th>
                          <th>Assessment attempts</th>
                          <th>Avg. progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {modules.map((module) => (
                          <tr key={module.moduleId}>
                            <td>
                              <strong>{module.title}</strong>
                              {module.description && (
                                <small>{module.description}</small>
                              )}
                            </td>
                            <td>{module.status || '—'}</td>
                            <td>
                              {formatNumber(module.completedProgressRecords)}
                            </td>
                            <td>{formatNumber(module.inProgressRecords)}</td>
                            <td>
                              {formatNumber(module.totalAssessmentAttempts)}
                            </td>
                            <td>
                              {formatPercentage(
                                module.averageProgressPercentage,
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </section>
      )}

      {activeTab === 'feedback' && (
        <section className="program-reports__content">
          {loadingInsights ? (
            <p className="reports-state" role="status">
              Loading feedback reports…
            </p>
          ) : errors.insights ? (
            <div className="reports-state reports-state--error" role="alert">
              <p>{errors.insights}</p>
              <Button
                kind="tertiary"
                size="sm"
                onClick={() => setRefreshKey((value) => value + 1)}
              >
                Retry
              </Button>
            </div>
          ) : !feedback ? (
            <p className="reports-state">
              Feedback report information is not available.
            </p>
          ) : (
            <>
              <div className="reports-section-heading">
                <div>
                  <h2>Feedback overview</h2>
                  <p>Feedback submitted across the programme</p>
                </div>
                <span>Generated {formatDate(generatedAt)}</span>
              </div>

              <div className="reports-metrics">
                <MetricCard
                  label="Total feedback"
                  value={formatNumber(feedback.summary.totalFeedback)}
                />
                <MetricCard
                  label="Reviewed"
                  value={formatNumber(feedback.summary.reviewedFeedback)}
                />
                <MetricCard
                  label="Pending review"
                  value={formatNumber(feedback.summary.pendingReview)}
                />
                <MetricCard
                  label="Review rate"
                  value={formatPercentage(
                    feedback.summary.reviewRatePercentage,
                  )}
                />
              </div>

              <div className="reports-grid">
                <BreakdownPanel
                  title="Feedback by status"
                  items={feedback.breakdowns.byStatus}
                />
                <BreakdownPanel
                  title="Feedback by category"
                  items={feedback.breakdowns.byCategory}
                />
                <BreakdownPanel
                  title="Feedback by county"
                  items={feedback.breakdowns.byCounty}
                />
                <BreakdownPanel
                  title="Feedback by module"
                  items={feedback.breakdowns.byModule}
                />
              </div>

              <TrendPanel
                title="Feedback trend"
                items={feedback.trend}
              />
            </>
          )}
        </section>
      )}

      {activeTab === 'challenges' && (
        <section className="program-reports__content">
          {loadingInsights ? (
            <p className="reports-state" role="status">
              Loading challenges and actions reports…
            </p>
          ) : errors.insights ? (
            <div className="reports-state reports-state--error" role="alert">
              <p>{errors.insights}</p>
              <Button
                kind="tertiary"
                size="sm"
                onClick={() => setRefreshKey((value) => value + 1)}
              >
                Retry
              </Button>
            </div>
          ) : !challenges || !actions ? (
            <p className="reports-state">
              Challenges and actions report information is not available.
            </p>
          ) : (
            <>
              <div className="reports-section-heading">
                <div>
                  <h2>Challenges overview</h2>
                  <p>Programme challenges and their resolution status</p>
                </div>
                <span>Generated {formatDate(generatedAt)}</span>
              </div>

              <div className="reports-metrics">
                <MetricCard
                  label="Total challenges"
                  value={formatNumber(challenges.summary.totalChallenges)}
                />
                <MetricCard
                  label="Unresolved"
                  value={formatNumber(challenges.summary.unresolvedChallenges)}
                />
                <MetricCard
                  label="Resolved"
                  value={formatNumber(challenges.summary.resolvedChallenges)}
                />
                <MetricCard
                  label="Resolution rate"
                  value={formatPercentage(
                    challenges.summary.resolutionRatePercentage,
                  )}
                />
              </div>

              <div className="reports-metrics reports-metrics--secondary">
                <MetricCard
                  label="Total actions"
                  value={formatNumber(actions.summary.totalActions)}
                />
                <MetricCard
                  label="Submitted"
                  value={formatNumber(actions.summary.submittedActions)}
                />
                <MetricCard
                  label="Pending verification"
                  value={formatNumber(actions.summary.pendingVerification)}
                />
                <MetricCard
                  label="Overdue actions"
                  value={formatNumber(actions.summary.overdueActions)}
                />
              </div>

              <div className="reports-grid">
                <BreakdownPanel
                  title="Challenges by status"
                  items={challenges.breakdowns.byStatus}
                />
                <BreakdownPanel
                  title="Challenges by priority"
                  items={challenges.breakdowns.byPriority}
                />
                <BreakdownPanel
                  title="Challenges by category"
                  items={challenges.breakdowns.byCategory}
                />
                <BreakdownPanel
                  title="Actions by status"
                  items={actions.breakdowns.byStatus}
                />
              </div>

              <TrendPanel
                title="Challenges trend"
                items={challenges.trend}
              />
            </>
          )}
        </section>
      )}
    </main>
  )
}

export default ReportsPage
