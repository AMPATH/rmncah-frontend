import { useEffect, useRef, useState } from 'react'
import {
  Button,
  StructuredListBody,
  StructuredListCell,
  StructuredListHead,
  StructuredListRow,
  StructuredListWrapper,
  Tag,
  Tile,
} from '@carbon/react'
import { ArrowLeft } from '@carbon/icons-react'

import MenteeHistory from '../../../../components/workflow/MenteeHistory'
import { ProgressCell, ProgressStatusTag } from '../progress/ProgressCell'
import type {
  MentorAssignedMentee,
  MentorMenteeAttempt,
  MentorMenteeModule,
} from '../../types/mentor.types'

interface MenteeProgressDetailsProps {
  mentee: MentorAssignedMentee
  onClose: () => void
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function attemptType(type: string | null): string {
  if (type === 'FINAL_EXAM') return 'Final exam'
  if (type === 'SECTION_QUIZ') return 'Section quiz'
  return 'Assessment'
}

function AttemptResult({ status }: { status: string }) {
  if (status === 'PASSED') return <Tag type="green" size="sm">Passed</Tag>
  if (status === 'FAILED') return <Tag type="red" size="sm">Failed</Tag>
  return <Tag type="blue" size="sm">In progress</Tag>
}

function Attempts({ attempts, moduleTitle }: { attempts: MentorMenteeAttempt[]; moduleTitle: string }) {
  if (attempts.length === 0) {
    return <p className="mentee-module__note">No quiz or exam attempts yet.</p>
  }

  return (
    <StructuredListWrapper isCondensed aria-label={`Quiz and exam attempts for ${moduleTitle}`}>
      <StructuredListHead>
        <StructuredListRow head>
          <StructuredListCell head>Quiz or exam</StructuredListCell>
          <StructuredListCell head>Attempt</StructuredListCell>
          <StructuredListCell head>Score</StructuredListCell>
          <StructuredListCell head>Pass mark</StructuredListCell>
          <StructuredListCell head>Result</StructuredListCell>
          <StructuredListCell head>Submitted</StructuredListCell>
        </StructuredListRow>
      </StructuredListHead>
      <StructuredListBody>
        {attempts.map((attempt) => {
          // An unfinished attempt is stored with a score of 0.
          const submitted = attempt.status === 'PASSED' || attempt.status === 'FAILED'
          return (
            <StructuredListRow key={attempt.id}>
              <StructuredListCell>
                {attempt.title} ({attemptType(attempt.type)})
              </StructuredListCell>
              <StructuredListCell>{attempt.attemptNumber}</StructuredListCell>
              <StructuredListCell>
                {submitted && attempt.score !== null ? `${attempt.score}%` : '—'}
              </StructuredListCell>
              <StructuredListCell>
                {attempt.passMark !== null ? `${attempt.passMark}%` : '—'}
              </StructuredListCell>
              <StructuredListCell>
                <AttemptResult status={attempt.status} />
              </StructuredListCell>
              <StructuredListCell>{formatDate(attempt.submittedAt)}</StructuredListCell>
            </StructuredListRow>
          )
        })}
      </StructuredListBody>
    </StructuredListWrapper>
  )
}

function ModuleProgress({ module }: { module: MentorMenteeModule }) {
  return (
    <Tile className="mentee-module">
      <div className="mentee-module__header">
        <div>
          <h4>{module.title}</h4>
          <p>{module.cohortName}</p>
        </div>
        <ProgressStatusTag status={module.status} />
      </div>
      <ProgressCell value={module.progressPercentage} label={`Progress in ${module.title}`} />
      {module.progressPercentage === 100 && module.status === 'In progress' && (
        <p className="mentee-module__note">
          All sections are done. The module is completed once the final exam is passed.
        </p>
      )}
      <dl className="mentee-module__dates">
        <div>
          <dt>Started</dt>
          <dd>{formatDate(module.startedAt)}</dd>
        </div>
        <div>
          <dt>Completed</dt>
          <dd>{formatDate(module.completedAt)}</dd>
        </div>
      </dl>
      <Attempts attempts={module.attempts} moduleTitle={module.title} />
    </Tile>
  )
}

export default function MenteeProgressDetails({ mentee, onClose }: MenteeProgressDetailsProps) {
  const [historyOpen, setHistoryOpen] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // The details open below the table, so bring them into view.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
    headingRef.current?.scrollIntoView?.({ block: 'center' })
  }, [])

  const facts = [
    { label: 'Cohort', value: mentee.cohortNames.join(', ') },
    { label: 'Facility', value: mentee.facilityNames.join(', ') || '—' },
    {
      label: 'Modules completed',
      value:
        mentee.progressAvailable && mentee.modules.length > 0
          ? `${mentee.completedModules} of ${mentee.modules.length}`
          : '—',
    },
    {
      label: 'Average progress',
      value: mentee.averageProgress === null ? '—' : `${mentee.averageProgress}%`,
    },
  ]

  return (
    <section className="mentee-details" aria-labelledby="mentee-details-heading">
      <div className="mentee-details__header">
        <div>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={onClose}>
            Back to mentees
          </Button>
          <h2 id="mentee-details-heading" ref={headingRef} tabIndex={-1}>
            {mentee.name}
          </h2>
          <p>{mentee.email}</p>
        </div>
        <Button kind="tertiary" size="sm" onClick={() => setHistoryOpen(true)}>
          Cohort history
        </Button>
      </div>

      {historyOpen && (
        <MenteeHistory
          menteeId={mentee.id}
          menteeName={mentee.name}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      <div className="mentee-details__grid">
        {facts.map((fact) => (
          <article key={fact.label}>
            <span>{fact.label}</span>
            <strong>{fact.value}</strong>
          </article>
        ))}
      </div>

      <h3 className="mentee-details__subheading">Module progress</h3>
      {!mentee.progressAvailable && (
        <p className="mentee-module__note">Some of this mentee's progress could not be loaded.</p>
      )}
      {mentee.progressAvailable && mentee.modules.length === 0 && (
        <p className="mentee-module__note">No modules have been assigned to this mentee yet.</p>
      )}
      <div className="mentee-details__modules">
        {mentee.modules.map((module) => (
          <ModuleProgress key={module.id} module={module} />
        ))}
      </div>
    </section>
  )
}
