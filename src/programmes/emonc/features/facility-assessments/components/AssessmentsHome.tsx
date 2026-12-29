import { useState } from 'react'
import { Button, InlineNotification, Select, SelectItem } from '@carbon/react'

import { RecordLink } from '../../county-mentor/components/shared/DetailParts'
import { formatDate, formatLabel } from '../../county-mentor/components/shared/labels'
import { PageHeader, StatTiles, StatusTag } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import ConfirmDialog from '../../mentor/components/cohorts/ConfirmDialog'
import type { BackendFacilityAssessment, MentorAssignedFacility } from '../data/assessment-backend.types'
import { latestScores, scoreOf } from '../data/assessment-scores'

import '../styles/assessments-home.scss'

interface AssessmentsHomeProps {
  title: string
  // Newest first.
  assessments: BackendFacilityAssessment[]
  facilities: MentorAssignedFacility[]
  facilityId: string
  error: string
  historyError: string
  // An assessment is being started or the list is loading again.
  busy: boolean
  canDelete: (assessment: BackendFacilityAssessment) => boolean
  onChooseFacility: (facilityId: string) => void
  onStart: () => Promise<void>
  onOpen: (assessment: BackendFacilityAssessment) => void
  onDelete: (assessment: BackendFacilityAssessment) => void
  onRefresh: () => void
}

const isDraft = (assessment: BackendFacilityAssessment) => assessment.status === 'DRAFT'

// The first page: start or continue an assessment, and see the earlier ones.
function AssessmentsHome({
  title,
  assessments,
  facilities,
  facilityId,
  error,
  historyError,
  busy,
  canDelete,
  onChooseFacility,
  onStart,
  onOpen,
  onDelete,
  onRefresh,
}: AssessmentsHomeProps) {
  const [confirming, setConfirming] = useState(false)

  const hasOneFacility = facilities.length === 1
  const facilityName = (id: string) => facilities.find((facility) => facility.id === id)?.name ?? 'Facility not available'

  const drafts = assessments.filter(isDraft)
  const draft = drafts.find((assessment) => assessment.facilityId === facilityId)
  const { latest, change } = latestScores(assessments, facilityId)
  const latestScore = latest && scoreOf(latest)

  return (
    <div className="county-page">
      <PageHeader
        title={title}
        description="Check how ready a facility is for obstetric and newborn emergencies."
        loading={busy}
        onRefresh={onRefresh}
      />

      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Something went wrong" subtitle={error} />}
      {historyError && (
        <InlineNotification kind="warning" lowContrast hideCloseButton title="Some assessments are missing" subtitle={historyError} />
      )}

      {facilities.length === 0 ? (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="No facility assigned"
          subtitle="Your account has no active Mentor role at a facility. Ask the County Mentor or the system administrator to add it."
        />
      ) : (
        <section className="assessments-home__start" aria-label="Start or continue">
          <div>
            <h2>{draft ? 'You have an unfinished assessment' : 'Start a new assessment'}</h2>
            <p>
              {draft
                ? `Started ${formatDate(draft.startedAt)}. Your answers are saved, so you can continue where you stopped.`
                : 'Your answers are saved as you go, so you can stop and continue later.'}
            </p>
            {hasOneFacility ? (
              <p className="assessments-home__facility">{facilities[0].name}</p>
            ) : (
              <Select
                id="assessment-facility"
                labelText="Facility"
                value={facilityId}
                onChange={(event) => onChooseFacility(event.target.value)}
              >
                <SelectItem value="" text="Choose a facility" />
                {facilities.map((facility) => (
                  <SelectItem key={facility.id} value={facility.id} text={facility.name} />
                ))}
              </Select>
            )}
          </div>
          <div className="county-page__header-actions">
            {draft ? (
              <>
                <Button kind="ghost" size="md" disabled={busy} onClick={() => setConfirming(true)}>Start another</Button>
                <Button size="md" disabled={busy} onClick={() => onOpen(draft)}>Continue assessment</Button>
              </>
            ) : (
              <Button size="md" disabled={busy || !facilityId} onClick={() => void onStart()}>Start assessment</Button>
            )}
          </div>
        </section>
      )}

      {assessments.length > 0 && (
        <StatTiles
          label="Assessment totals"
          stats={[
            { label: 'Finished', value: assessments.length - drafts.length, detail: 'Submitted assessments' },
            { label: 'Unfinished', value: drafts.length, detail: 'Still to be submitted' },
            {
              label: 'Latest score',
              value: latestScore === null ? '–' : `${latestScore}%`,
              detail: latest
                ? [!hasOneFacility && facilityName(latest.facilityId), formatDate(latest.submittedAt ?? latest.startedAt)].filter(Boolean).join(', ')
                : 'No score yet',
            },
            {
              label: 'Change',
              value: change === null ? '–' : `${change > 0 ? '+' : ''}${change}`,
              detail: change === null ? 'Needs two scored visits' : 'Points since the visit before',
            },
          ]}
        />
      )}

      <RecordTable
        title="Assessment history"
        description="Each visit is kept as its own assessment. Open a finished one to see its answers and findings."
        rows={assessments}
        rowId={(assessment) => assessment.id}
        empty="No assessments yet. They show here after you start the first one."
        filters={[
          ...(hasOneFacility
            ? []
            : [{ key: 'facility', all: 'All facilities', value: (assessment: BackendFacilityAssessment) => facilityName(assessment.facilityId) }]),
          ...(new Set(assessments.map((assessment) => assessment.status)).size > 1
            ? [{ key: 'status', all: 'All statuses', value: (assessment: BackendFacilityAssessment) => formatLabel(assessment.status) }]
            : []),
        ]}
        columns={[
          {
            key: 'started',
            header: 'Visit',
            value: (assessment) => assessment.startedAt,
            cell: (assessment) => (
              <span className="county-table__name">
                <RecordLink onClick={() => onOpen(assessment)}>{formatDate(assessment.startedAt)}</RecordLink>
                <span>{facilityName(assessment.facilityId)}</span>
              </span>
            ),
          },
          {
            key: 'submitted',
            header: 'Submitted',
            value: (assessment) => assessment.submittedAt,
            cell: (assessment) => (assessment.submittedAt ? formatDate(assessment.submittedAt) : '–'),
          },
          {
            key: 'score',
            header: 'Score',
            value: scoreOf,
            cell: (assessment) => {
              const score = scoreOf(assessment)
              return score === null ? <span className="county-page__muted">Not scored</span> : `${score}%`
            },
          },
          {
            key: 'status',
            header: 'Status',
            onPhone: true,
            value: (assessment) => assessment.status,
            cell: (assessment) => <StatusTag status={assessment.status} />,
          },
          {
            key: 'actions',
            header: 'Actions',
            notSortable: true,
            onPhone: true,
            value: () => null,
            cell: (assessment) => (
              <div className="assessments-home__actions">
                <Button kind="ghost" size="sm" disabled={busy} onClick={() => onOpen(assessment)}>
                  {isDraft(assessment) ? 'Continue' : 'View'}
                </Button>
                {isDraft(assessment) && canDelete(assessment) && (
                  <Button kind="danger--ghost" size="sm" disabled={busy} onClick={() => onDelete(assessment)}>Delete</Button>
                )}
              </div>
            ),
          },
        ]}
      />

      {confirming && (
        <ConfirmDialog
          title="Start another assessment?"
          action="Start another"
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            await onStart()
            setConfirming(false)
          }}
        >
          <p>
            {facilityName(facilityId)} already has an unfinished assessment. Start another only for a new visit. The unfinished one stays in the
            history.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default AssessmentsHome
