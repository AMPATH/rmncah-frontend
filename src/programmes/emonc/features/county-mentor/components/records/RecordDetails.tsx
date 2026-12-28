import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Breadcrumb,
  BreadcrumbItem,
  InlineNotification,
  SkeletonText,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tag,
} from '@carbon/react'

import DeactivateMentor from '../../../../components/workflow/DeactivateMentor'
import { getMenteeHistory } from '../../../../services/workflow.service'
import type { HistoryEntry } from '../../../../services/workflow.service'
import type { CountyCohort, CountyDirectory, CountyMentor } from '../../services/county-directory.api'
import { hasLeft } from '../../services/county-directory.api'
import type { CountyMenteeRecord } from '../../services/county-mentees.api'
import { formatDate, formatLabel } from '../shared/labels'
import { ProgressValue, StatTiles, StatusTag } from '../shared/PageParts'
import RecordTable from '../shared/RecordTable'
import { CohortList, MemberList } from './RecordLists'
import type { OpenRecord } from './RecordLists'

const percent = (value: number | null) => (value === null ? '–' : `${value}%`)

function Facts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className="county-page__facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || 'Not recorded'}</dd>
        </div>
      ))}
    </dl>
  )
}

function DetailHeader({ title, subtitle, tag, action }: { title: string; subtitle?: string; tag?: ReactNode; action?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)

  // Start at the top, and let a screen reader say what was opened.
  useEffect(() => heading.current?.focus(), [])

  return (
    <header className="county-page__header">
      <div>
        <div className="county-page__title">
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          {tag}
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

function assessmentStat(members: CountyMenteeRecord[]) {
  const attempts = members.reduce((sum, member) => sum + member.summary.totalAssessmentAttempts, 0)
  const passed = members.reduce((sum, member) => sum + member.summary.passedAttempts, 0)
  return { label: 'Assessments passed', value: passed, detail: `Out of ${attempts.toLocaleString()} attempts` }
}

// ---- Mentor ----

interface MentorDetailsProps {
  mentor: CountyMentor
  assignmentId: string | null
  onOpen: (record: OpenRecord) => void
  onDeactivated: (name: string) => void
}

function MentorDetails({ mentor, assignmentId, onOpen, onDeactivated }: MentorDetailsProps) {
  const members = mentor.cohorts.flatMap((cohort) => cohort.members)

  return (
    <>
      <DetailHeader
        title={mentor.name}
        subtitle={mentor.email}
        tag={mentor.isDeactivated && <Tag type="gray">Deactivated</Tag>}
        action={
          !mentor.isDeactivated && (
            <DeactivateMentor
              mentorId={mentor.id}
              mentorName={mentor.name}
              assignmentId={assignmentId}
              onDeactivated={() => onDeactivated(mentor.name)}
            />
          )
        }
      />
      <StatTiles
        label="Mentor totals"
        stats={[
          { label: 'Cohorts', value: mentor.cohorts.length, detail: `${mentor.activeCohorts} active` },
          { label: 'Mentees', value: mentor.menteeCount, detail: 'In their cohorts' },
          { label: 'Average progress', value: percent(mentor.progress), detail: 'Of their mentees' },
          assessmentStat(members),
        ]}
      />
      <CohortList
        items={mentor.cohorts}
        showMentor={false}
        onOpen={onOpen}
        empty="This mentor has no cohort yet. Mentors create their own cohorts."
      />
      <MemberList items={members} onOpen={onOpen} empty="This mentor has no mentees yet." />
    </>
  )
}

// ---- Cohort ----

function CohortDetails({ cohort, onOpen }: { cohort: CountyCohort; onOpen: (record: OpenRecord) => void }) {
  return (
    <>
      <DetailHeader
        title={cohort.name}
        subtitle={cohort.description || 'You can see this cohort. Only its mentor can change it.'}
        tag={<StatusTag status={cohort.status} />}
      />
      <StatTiles
        label="Cohort totals"
        stats={[
          { label: 'Mentees', value: cohort.menteeCount, detail: 'In this cohort' },
          { label: 'Average progress', value: percent(cohort.progress), detail: 'Across all modules' },
          {
            label: 'Completed',
            value: cohort.members.filter((member) => member.membership.status === 'COMPLETED').length,
            detail: 'Mentees who finished',
          },
          assessmentStat(cohort.members),
        ]}
      />
      <Facts
        facts={[
          [
            'Mentor',
            <button key="mentor" type="button" className="cds--link" onClick={() => onOpen({ kind: 'mentor', id: cohort.mentorId })}>
              {cohort.mentorName}
            </button>,
          ],
          ['Facility', cohort.facility],
          ['Starts', formatDate(cohort.startDate)],
          ['Ends', formatDate(cohort.endDate)],
        ]}
      />
      <MemberList items={cohort.members} onOpen={onOpen} empty="This cohort has no mentees yet." />
    </>
  )
}

// ---- Mentee ----

function CohortHistory({ menteeId }: { menteeId: string }) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getMenteeHistory(menteeId)
      .then((list) => {
        if (!cancelled) setEntries(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Please try again.')
      })
    return () => {
      cancelled = true
    }
  }, [menteeId])

  if (error) {
    return <InlineNotification kind="error" lowContrast hideCloseButton title="The history could not be loaded" subtitle={error} />
  }
  if (!entries) return <SkeletonText paragraph lineCount={4} />

  // The last thing that happened in this cohort.
  const leftAt = (entry: HistoryEntry) => entry.completedAt || entry.transferredAt || entry.removedAt

  return (
    <RecordTable
      title="Cohort history"
      rows={entries}
      rowId={(entry) => entry.id}
      empty="This mentee has not been in any cohort yet."
      columns={[
        { key: 'cohort', header: 'Cohort', value: (entry) => entry.cohortName },
        { key: 'mentor', header: 'Mentor', value: (entry) => entry.mentor || null, cell: (entry) => entry.mentor || 'Deactivated mentor' },
        { key: 'facility', header: 'Facility', value: (entry) => entry.facility },
        { key: 'joined', header: 'Joined', value: (entry) => entry.assignedAt || null, cell: (entry) => formatDate(entry.assignedAt) },
        { key: 'left', header: 'Left or finished', value: (entry) => leftAt(entry) || null, cell: (entry) => (leftAt(entry) ? formatDate(leftAt(entry)) : '–') },
        { key: 'status', header: 'Status', onPhone: true, value: (entry) => entry.status, cell: (entry) => <StatusTag status={entry.status} /> },
      ]}
    />
  )
}

interface MenteeDetailsProps {
  id: string
  name: string
  email: string
  record: CountyMenteeRecord | null
  cohort: CountyCohort | null
  onOpen: (record: OpenRecord) => void
}

function MenteeDetails({ id, name, email, record, cohort, onOpen }: MenteeDetailsProps) {
  const header = (
    <DetailHeader
      title={name}
      subtitle={email}
      tag={record ? <StatusTag status={record.membership.status} /> : <Tag type="blue" size="sm">No cohort yet</Tag>}
    />
  )

  if (!record) {
    return (
      <>
        {header}
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title="Not in a cohort yet"
          subtitle="Progress and assessments show here after a mentor adds them to a cohort."
        />
      </>
    )
  }

  const attempts = record.modules.flatMap((module) =>
    module.assessments.map((assessment) => ({ ...assessment, module: module.module?.title ?? 'Module not available' })),
  )

  return (
    <>
      {header}
      <StatTiles
        label="Mentee totals"
        stats={[
          {
            label: 'Average progress',
            value: percent(record.modules.length > 0 ? Math.round(record.summary.averageProgressPercentage) : null),
            detail: 'Across all modules',
          },
          { label: 'Modules done', value: record.summary.completedModules, detail: `Out of ${record.summary.totalModules} modules` },
          { label: 'In progress', value: record.summary.inProgressModules, detail: `${record.summary.notStartedModules} not started` },
          assessmentStat([record]),
        ]}
      />
      <Facts
        facts={[
          [
            'Cohort',
            <button key="cohort" type="button" className="cds--link" onClick={() => onOpen({ kind: 'cohort', id: record.cohort.id })}>
              {record.cohort.name}
            </button>,
          ],
          [
            'Mentor',
            cohort && (
              <button key="mentor" type="button" className="cds--link" onClick={() => onOpen({ kind: 'mentor', id: cohort.mentorId })}>
                {cohort.mentorName}
              </button>
            ),
          ],
          ['Facility', record.facility?.name],
          ['Phone number', record.phoneNumber],
          ['Joined the cohort', formatDate(record.membership.assignedAt)],
          ['Account', formatLabel(record.accountStatus)],
        ]}
      />
      <Tabs>
        <TabList aria-label="Mentee information">
          <Tab>Modules</Tab>
          <Tab>Assessments</Tab>
          <Tab>Cohort history</Tab>
        </TabList>
        <TabPanels>
          <TabPanel>
            <RecordTable
              title="Modules"
              rows={record.modules}
              rowId={(module) => module.progressId}
              empty="No modules are recorded for this mentee yet."
              columns={[
                { key: 'title', header: 'Module', value: (module) => module.module?.title ?? 'Module not available' },
                {
                  key: 'progress',
                  header: 'Progress',
                  onPhone: true,
                  value: (module) => module.progressPercentage,
                  cell: (module) => <ProgressValue name={module.module?.title ?? 'module'} value={Math.round(module.progressPercentage)} />,
                },
                { key: 'started', header: 'Started', value: (module) => module.startedAt, cell: (module) => (module.startedAt ? formatDate(module.startedAt) : '–') },
                { key: 'completed', header: 'Completed', value: (module) => module.completedAt, cell: (module) => (module.completedAt ? formatDate(module.completedAt) : '–') },
                { key: 'status', header: 'Status', value: (module) => module.status, cell: (module) => <StatusTag status={module.status} /> },
              ]}
            />
          </TabPanel>
          <TabPanel>
            <RecordTable
              title="Assessments"
              rows={attempts}
              rowId={(attempt) => attempt.id}
              empty="No assessments taken yet."
              columns={[
                { key: 'title', header: 'Assessment', value: (attempt) => attempt.title ?? 'Assessment' },
                { key: 'module', header: 'Module', value: (attempt) => attempt.module },
                { key: 'attempt', header: 'Attempt', value: (attempt) => attempt.attemptNumber },
                {
                  key: 'score',
                  header: 'Score',
                  value: (attempt) => (attempt.score === null ? null : Number(attempt.score)),
                  cell: (attempt) => (attempt.score === null ? '–' : `${Number(attempt.score)}%`),
                },
                {
                  key: 'pass',
                  header: 'Pass mark',
                  value: (attempt) => (attempt.passMark === null ? null : Number(attempt.passMark)),
                  cell: (attempt) => (attempt.passMark === null ? '–' : `${Number(attempt.passMark)}%`),
                },
                { key: 'submitted', header: 'Submitted', value: (attempt) => attempt.submittedAt, cell: (attempt) => (attempt.submittedAt ? formatDate(attempt.submittedAt) : '–') },
                { key: 'status', header: 'Result', onPhone: true, value: (attempt) => attempt.status, cell: (attempt) => <StatusTag status={attempt.status} /> },
              ]}
            />
          </TabPanel>
          <TabPanel>
            <CohortHistory menteeId={id} />
          </TabPanel>
        </TabPanels>
      </Tabs>
      {hasLeft(record) && <p className="county-page__note">This mentee is no longer in this cohort.</p>}
    </>
  )
}

// ---- The open record, with the way back ----

interface RecordDetailsProps {
  // The page the user started from, e.g. "Mentors".
  rootTitle: string
  directory: CountyDirectory
  assignmentId: string | null
  // Every record opened so far, e.g. a mentor, then a cohort, then a mentee.
  trail: OpenRecord[]
  onTrailChange: (trail: OpenRecord[]) => void
  onDeactivated: (name: string) => void
}

function RecordDetails({ rootTitle, directory, assignmentId, trail, onTrailChange, onDeactivated }: RecordDetailsProps) {
  const records = directory.cohorts.flatMap((cohort) => cohort.members)

  function find(open: OpenRecord): { name: string; view: ReactNode } {
    const handleOpen = (next: OpenRecord) => {
      // Opening something already in the trail goes back to it.
      const index = trail.findIndex((item) => item.kind === next.kind && item.id === next.id)
      onTrailChange(index === -1 ? [...trail, next] : [...trail.slice(0, index), next])
    }

    if (open.kind === 'mentor') {
      const mentor = directory.mentors.find((item) => item.id === open.id)
      if (mentor) {
        return {
          name: mentor.name,
          view: <MentorDetails mentor={mentor} assignmentId={assignmentId} onOpen={handleOpen} onDeactivated={onDeactivated} />,
        }
      }
    } else if (open.kind === 'cohort') {
      const cohort = directory.cohorts.find((item) => item.id === open.id)
      if (cohort) return { name: cohort.name, view: <CohortDetails cohort={cohort} onOpen={handleOpen} /> }
    } else {
      const mentee = directory.mentees.find((item) => item.id === open.id)
      if (mentee) {
        const record = records.find((item) => item.membership.id === open.membershipId) ?? mentee.record
        const cohort = directory.cohorts.find((item) => item.id === record?.cohort.id) ?? null
        return {
          name: mentee.name,
          view: <MenteeDetails id={mentee.id} name={mentee.name} email={mentee.email} record={record} cohort={cohort} onOpen={handleOpen} />,
        }
      }
    }
    return { name: 'Not found', view: <p className="county-page__empty">This record is no longer available.</p> }
  }

  const open = trail[trail.length - 1]

  return (
    <>
      <Breadcrumb noTrailingSlash aria-label="Way back">
        <BreadcrumbItem>
          <button type="button" className="cds--link" onClick={() => onTrailChange([])}>{rootTitle}</button>
        </BreadcrumbItem>
        {trail.map((item, index) => (
          <BreadcrumbItem key={`${item.kind}-${item.id}`} isCurrentPage={index === trail.length - 1}>
            {index === trail.length - 1 ? (
              find(item).name
            ) : (
              <button type="button" className="cds--link" onClick={() => onTrailChange(trail.slice(0, index + 1))}>
                {find(item).name}
              </button>
            )}
          </BreadcrumbItem>
        ))}
      </Breadcrumb>
      <div className="county-page__details" key={`${open.kind}-${open.id}`}>{find(open).view}</div>
    </>
  )
}

export default RecordDetails
