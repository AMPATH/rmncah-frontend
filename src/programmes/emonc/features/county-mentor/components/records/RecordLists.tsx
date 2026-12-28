import { Tag } from '@carbon/react'

import type { CountyCohort, CountyMentee, CountyMentor } from '../../services/county-directory.api'
import type { CountyMenteeRecord } from '../../services/county-mentees.api'
import { formatDate, formatLabel } from '../shared/labels'
import { ProgressValue, StatusTag } from '../shared/PageParts'
import RecordTable from '../shared/RecordTable'

// Which record is open. A mentee can be in several cohorts, so membershipId says which one to show.
export type OpenRecord =
  | { kind: 'mentor'; id: string }
  | { kind: 'cohort'; id: string }
  | { kind: 'mentee'; id: string; membershipId?: string }

interface ListProps<Item> {
  items: Item[]
  onOpen: (record: OpenRecord) => void
  title?: string
  description?: string
  empty: string
}

// The name in the first column. It opens the record.
function NameLink({ name, detail, onClick }: { name: string; detail?: string; onClick: () => void }) {
  return (
    <span className="county-table__name">
      <button type="button" className="cds--link" onClick={onClick}>{name || 'Unnamed'}</button>
      {detail && <span>{detail}</span>}
    </span>
  )
}

const NO_COHORT = 'No cohort yet'

function mentorStatus(mentor: CountyMentor): string {
  if (mentor.isDeactivated) return 'Deactivated'
  if (mentor.cohorts.length === 0) return NO_COHORT
  return mentor.activeCohorts > 0 ? 'Active cohort' : 'No active cohort'
}

export function MentorList({ items, onOpen, title = 'Mentors', ...text }: ListProps<CountyMentor>) {
  return (
    <RecordTable
      {...text}
      title={title}
      rows={items}
      rowId={(mentor) => mentor.id}
      searchText={(mentor) => `${mentor.name} ${mentor.email} ${mentor.cohorts.map((cohort) => `${cohort.name} ${cohort.facility}`).join(' ')}`}
      filters={[{ key: 'status', all: 'All mentors', value: mentorStatus }]}
      columns={[
        {
          key: 'name',
          header: 'Mentor',
          value: (mentor) => mentor.name,
          cell: (mentor) => (
            <NameLink name={mentor.name} detail={mentor.email} onClick={() => onOpen({ kind: 'mentor', id: mentor.id })} />
          ),
        },
        { key: 'cohorts', header: 'Cohorts', value: (mentor) => mentor.cohorts.length },
        { key: 'mentees', header: 'Mentees', value: (mentor) => mentor.menteeCount },
        {
          key: 'progress',
          header: 'Progress',
          value: (mentor) => mentor.progress,
          cell: (mentor) => <ProgressValue name={mentor.name} value={mentor.progress} />,
        },
        {
          key: 'status',
          header: 'Status',
          onPhone: true,
          value: mentorStatus,
          cell: (mentor) => {
            const status = mentorStatus(mentor)
            return <Tag size="sm" type={status === 'Active cohort' ? 'green' : status === NO_COHORT ? 'blue' : 'gray'}>{status}</Tag>
          },
        },
      ]}
    />
  )
}

export function CohortList({ items, onOpen, title = 'Cohorts', showMentor = true, ...text }: ListProps<CountyCohort> & { showMentor?: boolean }) {
  return (
    <RecordTable
      {...text}
      title={title}
      rows={items}
      rowId={(cohort) => cohort.id}
      searchText={(cohort) => `${cohort.name} ${cohort.facility} ${cohort.mentorName}`}
      filters={[
        { key: 'facility', all: 'All facilities', value: (cohort) => cohort.facility },
        { key: 'status', all: 'All statuses', value: (cohort) => formatLabel(cohort.status) },
      ]}
      columns={[
        {
          key: 'name',
          header: 'Cohort',
          value: (cohort) => cohort.name,
          cell: (cohort) => (
            <NameLink name={cohort.name} detail={cohort.facility} onClick={() => onOpen({ kind: 'cohort', id: cohort.id })} />
          ),
        },
        ...(showMentor
          ? [{
              key: 'mentor',
              header: 'Mentor',
              value: (cohort: CountyCohort) => cohort.mentorName,
              cell: (cohort: CountyCohort) => (
                <NameLink name={cohort.mentorName} onClick={() => onOpen({ kind: 'mentor', id: cohort.mentorId })} />
              ),
            }]
          : []),
        { key: 'mentees', header: 'Mentees', value: (cohort) => cohort.menteeCount },
        {
          key: 'progress',
          header: 'Progress',
          value: (cohort) => cohort.progress,
          cell: (cohort) => <ProgressValue name={cohort.name} value={cohort.progress} />,
        },
        { key: 'ends', header: 'Ends', value: (cohort) => cohort.endDate || null, cell: (cohort) => formatDate(cohort.endDate) },
        {
          key: 'status',
          header: 'Status',
          onPhone: true,
          value: (cohort) => formatLabel(cohort.status),
          cell: (cohort) => <StatusTag status={cohort.status} />,
        },
      ]}
    />
  )
}

const menteeStatus = (mentee: CountyMentee) => (mentee.record ? formatLabel(mentee.record.membership.status) : NO_COHORT)
const menteeProgress = (record: CountyMenteeRecord | null) =>
  record && record.modules.length > 0 ? Math.round(record.summary.averageProgressPercentage) : null

export function MenteeList({ items, onOpen, title = 'Mentees', ...text }: ListProps<CountyMentee>) {
  return (
    <RecordTable
      {...text}
      title={title}
      rows={items}
      rowId={(mentee) => mentee.id}
      searchText={(mentee) =>
        `${mentee.name} ${mentee.email} ${mentee.cohort?.name ?? ''} ${mentee.cohort?.facility ?? ''} ${mentee.cohort?.mentorName ?? ''}`
      }
      filters={[
        { key: 'facility', all: 'All facilities', value: (mentee) => mentee.cohort?.facility ?? '' },
        { key: 'cohort', all: 'All cohorts', value: (mentee) => mentee.cohort?.name ?? '' },
        { key: 'status', all: 'All statuses', value: menteeStatus },
      ]}
      columns={[
        {
          key: 'name',
          header: 'Mentee',
          value: (mentee) => mentee.name,
          cell: (mentee) => (
            <NameLink name={mentee.name} detail={mentee.email} onClick={() => onOpen({ kind: 'mentee', id: mentee.id })} />
          ),
        },
        {
          key: 'cohort',
          header: 'Cohort',
          value: (mentee) => mentee.cohort?.name ?? null,
          cell: ({ cohort }) =>
            cohort ? (
              <NameLink name={cohort.name} detail={cohort.facility} onClick={() => onOpen({ kind: 'cohort', id: cohort.id })} />
            ) : '–',
        },
        {
          key: 'mentor',
          header: 'Mentor',
          value: (mentee) => mentee.cohort?.mentorName ?? null,
          cell: ({ cohort }) =>
            cohort ? <NameLink name={cohort.mentorName} onClick={() => onOpen({ kind: 'mentor', id: cohort.mentorId })} /> : '–',
        },
        {
          key: 'progress',
          header: 'Progress',
          value: (mentee) => menteeProgress(mentee.record),
          cell: (mentee) => <ProgressValue name={mentee.name} value={menteeProgress(mentee.record)} />,
        },
        {
          key: 'status',
          header: 'Status',
          onPhone: true,
          value: menteeStatus,
          cell: (mentee) =>
            mentee.record ? <StatusTag status={mentee.record.membership.status} /> : <Tag size="sm" type="blue">{NO_COHORT}</Tag>,
        },
      ]}
    />
  )
}

// The mentees of one cohort, or of all cohorts of one mentor.
export function MemberList({ items, onOpen, title = 'Mentees', ...text }: ListProps<CountyMenteeRecord>) {
  return (
    <RecordTable
      {...text}
      title={title}
      rows={items}
      rowId={(record) => record.membership.id}
      searchText={(record) => `${record.fullName} ${record.email} ${record.cohort.name}`}
      columns={[
        {
          key: 'name',
          header: 'Mentee',
          value: (record) => record.fullName,
          cell: (record) => (
            <NameLink
              name={record.fullName}
              detail={record.email}
              onClick={() => onOpen({ kind: 'mentee', id: record.id, membershipId: record.membership.id })}
            />
          ),
        },
        { key: 'cohort', header: 'Cohort', value: (record) => record.cohort.name },
        {
          key: 'modules',
          header: 'Modules done',
          value: (record) => record.summary.completedModules,
          cell: (record) => `${record.summary.completedModules} of ${record.summary.totalModules}`,
        },
        {
          key: 'progress',
          header: 'Progress',
          value: menteeProgress,
          cell: (record) => <ProgressValue name={record.fullName} value={menteeProgress(record)} />,
        },
        {
          key: 'status',
          header: 'Status',
          onPhone: true,
          value: (record) => formatLabel(record.membership.status),
          cell: (record) => <StatusTag status={record.membership.status} />,
        },
      ]}
    />
  )
}
