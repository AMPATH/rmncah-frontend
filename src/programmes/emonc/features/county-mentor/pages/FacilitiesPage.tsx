
import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  InlineNotification,
  Search,
  Select,
  SelectItem,
  Tag,
} from '@carbon/react'

import {
  ArrowLeft,
} from '@carbon/icons-react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'

import {
  findCountyAssignmentId,
} from '../services/mentor-account.api.ts'

import {
  countyFacilitiesApi,
} from '../services/county-facilities.api.ts'

import type {
  CountyFacilitiesResponse,
} from '../services/county-facilities.api.ts'
import '../styles/county-mentor-facilities.scss'

interface FacilitiesPageProps {
  title: string
}

interface FacilitiesReportState {
  requestKey: string
  response: CountyFacilitiesResponse
  error: string
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Unable to load the county facilities report. Please try again.'
}

function formatNumber(value: number): string {
  return value.toLocaleString()
}

function formatPercentage(value: number): string {
  return `${Number(value || 0).toFixed(1)}%`
}

function getFacilityStatus(isActive: boolean): string {
  return isActive ? 'Active' : 'Inactive'
}

function getFacilityStatusTag(isActive: boolean) {
  return isActive ? 'green' : 'gray'
}

function FacilitiesPage({ title }: FacilitiesPageProps) {
  const { state } = useAuth()

  const user =
    state.status === 'signedIn'
      ? state.user
      : null

  const countyAssignmentId = findCountyAssignmentId(user)

  const [reportState, setReportState] =
    useState<FacilitiesReportState | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [facilityStatus, setFacilityStatus] = useState('all')
  const [coverageStatus, setCoverageStatus] = useState('all')

  const [selectedFacilityId, setSelectedFacilityId] =
    useState<string | null>(null)

  useEffect(() => {
    if (!countyAssignmentId) {
      return
    }

    let cancelled = false

    const assignmentId = countyAssignmentId
    const currentRequestKey = `${assignmentId}:${reloadKey}`

    async function loadFacilities() {
      try {
        const response =
          await countyFacilitiesApi.getFacilities(assignmentId)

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
          response: {
            generatedAt: '',
            county: {
              id: '',
              name: '',
              code: null,
            },
            facilities: [],
          },
          error: getErrorMessage(error),
        })
      }
    }

    void loadFacilities()

    return () => {
      cancelled = true
    }
  }, [countyAssignmentId, reloadKey])

  const requestKey = countyAssignmentId
    ? `${countyAssignmentId}:${reloadKey}`
    : ''

  const currentReport =
    reportState?.requestKey === requestKey
      ? reportState
      : null

  const facilities = useMemo(
    () => currentReport?.response.facilities ?? [],
    [currentReport?.response.facilities],
  )


  const countyName =
    currentReport?.response.county.name ?? ''

  const loadError = currentReport?.error ?? ''

  const loading =
    Boolean(countyAssignmentId) && currentReport === null

  const summary = useMemo(() => ({
    totalFacilities: facilities.length,

    activeFacilities: facilities.filter(
      (item) => item.facility.isActive,
    ).length,

    totalCohorts: facilities.reduce(
      (total, item) => total + item.totalCohorts,
      0,
    ),

    totalMentees: facilities.reduce(
      (total, item) => total + item.totalMentees,
      0,
    ),
  }), [facilities])

  const levels = useMemo(
    () =>
      [...new Set(
        facilities
          .map((item) => item.facility.level)
          .filter((level): level is string => Boolean(level)),
      )].sort(),
    [facilities],
  )

  const filteredFacilities = useMemo(() => {
    const searchTerm = search.trim().toLowerCase()

    return facilities.filter((record) => {
      const facility = record.facility

      const matchesSearch =
        !searchTerm ||
        facility.name.toLowerCase().includes(searchTerm) ||
        (facility.mflCode ?? '').toLowerCase().includes(searchTerm) ||
        (facility.level ?? '').toLowerCase().includes(searchTerm)

      const matchesLevel =
        levelFilter === 'all' ||
        facility.level === levelFilter

      const matchesStatus =
        facilityStatus === 'all' ||
        (facilityStatus === 'active' && facility.isActive) ||
        (facilityStatus === 'inactive' && !facility.isActive)

      const matchesCoverage =
        coverageStatus === 'all' ||
        (coverageStatus === 'covered' && record.activeCohorts > 0) ||
        (coverageStatus === 'uncovered' && record.activeCohorts === 0)

      return (
        matchesSearch &&
        matchesLevel &&
        matchesStatus &&
        matchesCoverage
      )
    })
  }, [
    facilities,
    search,
    levelFilter,
    facilityStatus,
    coverageStatus,
  ])

  const selectedFacility =
    facilities.find(
      (record) => record.facility.id === selectedFacilityId,
    ) ?? null

  function refreshFacilities() {
    setReloadKey((current) => current + 1)
  }

  function handleBackToDirectory() {
    setSelectedFacilityId(null)
  }

  return (
    <div className="county-facilities">

      {!selectedFacility ? (
        <>
          <header className="county-facilities__header">
            <div>
              <p className="county-facilities__eyebrow">
                COUNTY MENTOR WORKSPACE
              </p>

              <h1>{title}</h1>

              <p>
                Monitor facilities represented in county EmONC
                cohort reports, including mentorship participation
                and mentee assignment progress.
              </p>

              {countyName && (
                <p>
                  County: <strong>{countyName}</strong>
                </p>
              )}
            </div>
          </header>

          {!countyAssignmentId && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title="County assignment unavailable"
              subtitle="Your signed-in account does not have an active EmONC County Mentor assignment."
            />
          )}

          {loadError && (
            <div className="county-facilities__error">
              <InlineNotification
                kind="error"
                lowContrast
                title="Unable to load facilities"
                subtitle={loadError}
              />

              <Button
                kind="tertiary"
                size="sm"
                onClick={refreshFacilities}
              >
                Retry
              </Button>
            </div>
          )}

          <section className="county-facilities-summary">
            <article className="county-facilities-summary__card">
              <span>Facilities represented</span>
              <strong>{formatNumber(summary.totalFacilities)}</strong>
              <p>Facilities in county cohort reports</p>
            </article>

            <article className="county-facilities-summary__card">
              <span>Active facilities</span>
              <strong>{formatNumber(summary.activeFacilities)}</strong>
              <p>Facilities marked active in the report</p>
            </article>

            <article className="county-facilities-summary__card">
              <span>Total cohorts</span>
              <strong>{formatNumber(summary.totalCohorts)}</strong>
              <p>Cohorts represented across facilities</p>
            </article>

            <article className="county-facilities-summary__card">
              <span>Mentee assignments</span>
              <strong>{formatNumber(summary.totalMentees)}</strong>
              <p>Assignments represented in the report</p>
            </article>
          </section>

          <section className="county-facilities__directory">
            <div className="county-facilities__section-header">
              <div>
                <h2>Facility directory</h2>
                <p>
                  Facilities represented in the county cohort reports.
                </p>
              </div>

              <span className="county-facilities__count">
                {loading
                  ? 'Loading facilities...'
                  : `${filteredFacilities.length} of ${facilities.length} facilities`}
              </span>
            </div>

            <div className="county-facilities-filters">
              <div className="county-facilities-filters__search">
                <Search
                  id="county-facility-search"
                  labelText="Search facilities"
                  placeholder="Search name, MFL code or level"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.currentTarget.value)
                  }
                />
              </div>

              <div>
                <Select
                  id="county-facility-level"
                  labelText="Facility level"
                  value={levelFilter}
                  onChange={(event) =>
                    setLevelFilter(event.currentTarget.value)
                  }
                >
                  <SelectItem value="all" text="All levels" />

                  {levels.map((level) => (
                    <SelectItem
                      key={level}
                      value={level}
                      text={level}
                    />
                  ))}
                </Select>
              </div>

              <div>
                <Select
                  id="county-facility-status"
                  labelText="Facility status"
                  value={facilityStatus}
                  onChange={(event) =>
                    setFacilityStatus(event.currentTarget.value)
                  }
                >
                  <SelectItem value="all" text="All statuses" />
                  <SelectItem value="active" text="Active" />
                  <SelectItem value="inactive" text="Inactive" />
                </Select>
              </div>

              <div>
                <Select
                  id="county-facility-coverage"
                  labelText="Cohort coverage"
                  value={coverageStatus}
                  onChange={(event) =>
                    setCoverageStatus(event.currentTarget.value)
                  }
                >
                  <SelectItem value="all" text="All coverage" />
                  <SelectItem value="covered" text="Has active cohort" />
                  <SelectItem value="uncovered" text="No active cohort" />
                </Select>
              </div>
            </div>

            <div className="county-facilities-table-wrapper">
              <table className="county-facilities-table">
                <thead>
                  <tr>
                    <th>Facility</th>
                    <th>Level</th>
                    <th>Total cohorts</th>
                    <th>Active cohorts</th>
                    <th>Mentee assignments</th>
                    <th>Active assignments</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredFacilities.map((record) => {
                    const facility = record.facility

                    return (
                      <tr key={facility.id}>
                        <td>
                          <div className="county-facilities-table__identity">
                            <strong>{facility.name}</strong>
                            <span>
                              {facility.mflCode ?? 'MFL code not recorded'}
                            </span>
                          </div>
                        </td>

                        <td>{facility.level ?? 'Not recorded'}</td>

                        <td>{formatNumber(record.totalCohorts)}</td>

                        <td>{formatNumber(record.activeCohorts)}</td>

                        <td>{formatNumber(record.totalMentees)}</td>

                        <td>{formatNumber(record.activeMentees)}</td>

                        <td>
                          <Tag type={getFacilityStatusTag(facility.isActive)}>
                            {getFacilityStatus(facility.isActive)}
                          </Tag>
                        </td>

                        <td>
                          <Button
                            kind="ghost"
                            size="sm"
                            onClick={() =>
                              setSelectedFacilityId(facility.id)
                            }
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    )
                  })}

                  {loading && (
                    <tr>
                      <td colSpan={8}>
                        <div className="county-facilities__empty">
                          <p>Loading county facilities...</p>
                        </div>
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    !loadError &&
                    countyAssignmentId &&
                    filteredFacilities.length === 0 && (
                      <tr>
                        <td colSpan={8}>
                          <div className="county-facilities__empty">
                            <h3>
                              {facilities.length === 0
                                ? 'No facilities represented'
                                : 'No facilities found'}
                            </h3>
                            <p>
                              {facilities.length === 0
                                ? 'The county facilities report currently contains no facility records.'
                                : 'Try changing your search or filter selections.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="county-facility-details">
          <div className="county-facility-details__header">
            <div>
              <Button
                kind="ghost"
                size="sm"
                renderIcon={ArrowLeft}
                onClick={handleBackToDirectory}
              >
                Back to facilities
              </Button>

              <h1>{selectedFacility.facility.name}</h1>

              <p>
                {countyName}
                {selectedFacility.facility.level
                  ? ` · ${selectedFacility.facility.level}`
                  : ''}
              </p>
            </div>

            <Tag
              type={getFacilityStatusTag(
                selectedFacility.facility.isActive,
              )}
            >
              {getFacilityStatus(selectedFacility.facility.isActive)}
            </Tag>
          </div>

          <div className="county-facility-details__section">
            <h2>Facility information</h2>

            <div className="county-facility-details__grid">
              <article>
                <span>Facility name</span>
                <strong>{selectedFacility.facility.name}</strong>
              </article>

              <article>
                <span>County</span>
                <strong>{countyName || 'Not recorded'}</strong>
              </article>

              <article>
                <span>Facility code</span>
                <strong>
                  {selectedFacility.facility.mflCode ?? 'Not recorded'}
                </strong>
              </article>

              <article>
                <span>Facility level</span>
                <strong>
                  {selectedFacility.facility.level ?? 'Not recorded'}
                </strong>
              </article>

              <article>
                <span>Facility status</span>
                <strong>
                  {getFacilityStatus(selectedFacility.facility.isActive)}
                </strong>
              </article>
            </div>
          </div>

          <div className="county-facility-details__section">
            <h2>Programme participation</h2>

            <div className="county-facility-details__metrics">
              <article>
                <span>Total cohorts</span>
                <strong>{formatNumber(selectedFacility.totalCohorts)}</strong>
                <small>
                  {formatNumber(selectedFacility.activeCohorts)} active ·{' '}
                  {formatNumber(selectedFacility.completedCohorts)} completed
                </small>
              </article>

              <article>
                <span>Mentee assignments</span>
                <strong>{formatNumber(selectedFacility.totalMentees)}</strong>
                <small>
                  {formatNumber(selectedFacility.activeMentees)} active ·{' '}
                  {formatNumber(selectedFacility.completedMentees)} completed
                </small>
              </article>

              <article>
                <span>Average progress</span>
                <strong>
                  {formatPercentage(
                    selectedFacility.averageProgressPercentage,
                  )}
                </strong>
                <small>Reported facility average</small>
              </article>
            </div>
          </div>

          <div className="county-facility-details__section">
            <h2>Assessment activity</h2>

            <div className="county-facility-details__metrics">
              <article>
                <span>Total attempts</span>
                <strong>
                  {formatNumber(selectedFacility.totalAssessmentAttempts)}
                </strong>
                <small>Assessment attempts recorded</small>
              </article>

              <article>
                <span>Passed attempts</span>
                <strong>
                  {formatNumber(selectedFacility.passedAttempts)}
                </strong>
                <small>Passed assessment attempts</small>
              </article>

              <article>
                <span>Failed attempts</span>
                <strong>
                  {formatNumber(selectedFacility.failedAttempts)}
                </strong>
                <small>Failed assessment attempts</small>
              </article>
            </div>
          </div>

          <div className="county-facility-details__section">
            <h2>Data scope</h2>
            <p>
              This facility profile reflects its participation in the
              county cohort report. It does not provide a complete
              registered mentor or mentee directory, individual cohort
              records, or facility-level staff assignments.
            </p>
          </div>
        </section>
      )}
    </div>
  )
}

export default FacilitiesPage
