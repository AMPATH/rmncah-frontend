import { useEffect, useState } from 'react'
import type { ComponentType, KeyboardEvent, MouseEvent } from 'react'

import {
  Button,
  ClickableTile,
  ContainedList,
  ContainedListItem,
  DataTable,
  InlineNotification,
  SkeletonText,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
} from '@carbon/react'
import {
  ArrowRight,
  Chat,
  CheckmarkFilled,
  Renew,
  TaskComplete,
  UserFollow,
  WarningAlt,
} from '@carbon/icons-react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import { getCountyTransferRequests } from '../../../services/workflow.service'
import { formatDate, formatLabel } from '../components/shared/labels'
import { ProgressValue } from '../components/shared/PageParts'
import { getCountyDirectory } from '../services/county-directory.api'
import type { CountyMentor } from '../services/county-directory.api'
import { countyOverviewApi } from '../services/county-overview.api'
import type { CountyChallengeRecord, CountyFeedbackRecord } from '../services/county-overview.api'
import { findCountyAssignmentId, findCountyId } from '../services/mentor-account.api'

import '../styles/county-mentor-dashboard.scss'

interface OverviewPageProps {
  title: string
  onNavigate: (path: string) => void
}

const paths = {
  mentors: '/county-mentor/mentors',
  mentees: '/county-mentor/mentees',
  transfers: '/county-mentor/mentees?tab=transfers',
  cohorts: '/county-mentor/cohorts',
  feedback: '/county-mentor/feedback',
  reports: '/county-mentor/reports',
}

const MENTORS_SHOWN = 5
const UPDATES_SHOWN = 6

const openChallengeStatuses = ['REPORTED', 'UNDER_REVIEW', 'ACKNOWLEDGED', 'IN_PROGRESS']
const openFeedbackStatuses = ['SUBMITTED', 'UNDER_REVIEW']

type TagType = 'blue' | 'cyan' | 'gray' | 'green' | 'purple' | 'red' | 'teal'

const statusTags: Record<string, TagType> = {
  SUBMITTED: 'blue',
  REPORTED: 'blue',
  UNDER_REVIEW: 'cyan',
  ACKNOWLEDGED: 'cyan',
  IN_PROGRESS: 'purple',
  RESPONDED: 'green',
  RESOLVED: 'green',
  REJECTED: 'red',
}

// Each request can fail on its own. A null value means that one could not be loaded.
async function loadOverview(assignmentId: string, countyId: string, userId: string) {
  const orNull = <T,>(request: Promise<T>): Promise<T | null> => request.catch(() => null)

  const [directory, transfers, feedback, challenges, actions] = await Promise.all([
    orNull(getCountyDirectory(assignmentId, countyId, userId)),
    orNull(getCountyTransferRequests(assignmentId)),
    orNull(countyOverviewApi.getFeedback()),
    orNull(countyOverviewApi.getChallenges()),
    orNull(countyOverviewApi.getActionsToReview()),
  ])

  return { directory, transfers, feedback, challenges, actions, updatedAt: new Date() }
}

type OverviewData = Awaited<ReturnType<typeof loadOverview>>

// ---- Needs your action ----

interface ActionItem {
  label: string
  detail: string
  total: number | null
  icon: ComponentType<{ size?: number }>
  path: string
}

function getActionItems(data: OverviewData): ActionItem[] {
  return [
    {
      label: 'Transfer requests',
      detail: 'Mentees asking to change mentor',
      total: data.transfers?.length ?? null,
      icon: UserFollow,
      path: paths.transfers,
    },
    {
      label: 'Feedback to review',
      detail: 'Sent by mentees and mentors, not answered yet',
      total: data.feedback?.filter((item) => openFeedbackStatuses.includes(item.status)).length ?? null,
      icon: Chat,
      path: paths.feedback,
    },
    {
      label: 'Open challenges',
      detail: 'Reported problems that are not resolved',
      total: data.challenges?.filter((item) => openChallengeStatuses.includes(item.status)).length ?? null,
      icon: WarningAlt,
      path: paths.feedback,
    },
    {
      label: 'Follow-up actions to check',
      detail: 'Finished work sent to you for review',
      total: data.actions,
      icon: TaskComplete,
      path: paths.feedback,
    },
  ]
}

function ActionList({ data, onNavigate }: { data: OverviewData; onNavigate: (path: string) => void }) {
  const items = getActionItems(data)
  const waiting = items.reduce((sum, item) => sum + (item.total ?? 0), 0)
  const allLoaded = items.every((item) => item.total !== null)

  return (
    <ContainedList
      label={<h2>Needs your action</h2>}
      action={
        waiting > 0 ? (
          <Tag type="red" size="md">{waiting.toLocaleString()} waiting</Tag>
        ) : allLoaded ? (
          <Tag type="green" size="md">All done</Tag>
        ) : null
      }
    >
      {items.map(({ label, detail, total, icon: Icon, path }) => (
        <ContainedListItem key={label} onClick={() => onNavigate(path)}>
          <span className={`county-home__action${total ? ' county-home__action--waiting' : ''}`}>
            <Icon size={20} />
            <span className="county-home__action-text">
              <strong>{label}</strong>
              <span>{total === null ? 'Could not be loaded' : detail}</span>
            </span>
            {total === 0 ? (
              <span className="county-home__action-done">
                <CheckmarkFilled size={16} />
                None
              </span>
            ) : (
              <span className="county-home__action-total">{total === null ? '–' : total.toLocaleString()}</span>
            )}
            <ArrowRight size={16} />
          </span>
        </ContainedListItem>
      ))}
    </ContainedList>
  )
}

// ---- Totals ----

function TotalTiles({ data, onNavigate }: { data: OverviewData; onNavigate: (path: string) => void }) {
  const { mentors, mentees, cohorts, progress } = data.directory ?? {}
  const active = cohorts?.filter((cohort) => cohort.status === 'ACTIVE').length ?? 0
  const withoutCohort = (total = 0) => `${total.toLocaleString()} with no cohort yet`

  const tiles = [
    {
      label: 'Mentors',
      value: mentors?.length.toLocaleString(),
      detail: withoutCohort(mentors?.filter((mentor) => mentor.cohorts.length === 0).length),
      path: paths.mentors,
    },
    {
      label: 'Mentees',
      value: mentees?.length.toLocaleString(),
      detail: withoutCohort(mentees?.filter((mentee) => !mentee.record).length),
      path: paths.mentees,
    },
    {
      label: 'Cohorts',
      value: cohorts?.length.toLocaleString(),
      detail: `${active.toLocaleString()} active`,
      path: paths.cohorts,
    },
    {
      label: 'Average progress',
      value: progress === null ? 'None' : progress === undefined ? undefined : `${progress}%`,
      detail: progress === null ? 'Nothing recorded yet' : 'Across county cohorts',
      path: paths.reports,
    },
  ]

  return (
    <section className="county-home__totals" aria-label="County totals">
      {tiles.map((tile) => (
        <ClickableTile
          key={tile.label}
          href={`/emonc${tile.path}`}
          onClick={(event: MouseEvent | KeyboardEvent) => {
            // Ctrl or Cmd click still opens a new tab.
            if (event.ctrlKey || event.metaKey || event.shiftKey) return
            event.preventDefault()
            onNavigate(tile.path)
          }}
        >
          <span className="county-home__total-label">{tile.label}</span>
          <strong className="county-home__total-value">{tile.value ?? '–'}</strong>
          <span className="county-home__total-detail">
            {tile.value === undefined ? 'Could not be loaded' : tile.detail}
          </span>
        </ClickableTile>
      ))}
    </section>
  )
}

// ---- Mentor progress ----

const mentorHeaders = [
  { key: 'name', header: 'Mentor' },
  { key: 'cohorts', header: 'Cohorts' },
  { key: 'mentees', header: 'Mentees' },
  { key: 'progress', header: 'Average progress' },
]

const NO_COHORT = 102
const NOT_RECORDED = 101

// Lowest progress first, so the mentors who may need support are on top.
// Mentors with nothing recorded get a number above 100, which keeps them last.
function getMentorRows(mentors: CountyMentor[]) {
  return mentors
    .map((mentor) => ({
      id: mentor.id,
      name: mentor.name,
      cohorts: mentor.cohorts.length,
      mentees: mentor.menteeCount,
      progress: mentor.cohorts.length === 0 ? NO_COHORT : (mentor.progress ?? NOT_RECORDED),
    }))
    .sort((a, b) => a.progress - b.progress || a.name.localeCompare(b.name))
}

function ProgressCell({ name, value }: { name: string; value: number }) {
  if (value === NO_COHORT) return <Tag type="blue" size="sm">No cohort yet</Tag>
  return <ProgressValue name={name} value={value === NOT_RECORDED ? null : value} />
}

function MentorProgress({ data, onNavigate }: { data: OverviewData; onNavigate: (path: string) => void }) {
  const mentors = data.directory?.mentors ?? null

  return (
    <section className="county-home__panel">
      <div className="county-home__panel-header">
        <div>
          <h2>Mentor progress</h2>
          <p>Lowest progress first, to show who may need support.</p>
        </div>
        <Button kind="ghost" size="sm" renderIcon={ArrowRight} onClick={() => onNavigate(paths.mentors)}>
          All mentors
        </Button>
      </div>

      {mentors === null ? (
        <p className="county-home__empty">Mentors could not be loaded.</p>
      ) : mentors.length === 0 ? (
        <p className="county-home__empty">No mentors yet. Invite the first one on the Mentors page.</p>
      ) : (
        <DataTable rows={getMentorRows(mentors)} headers={mentorHeaders} isSortable>
          {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
            <TableContainer>
              <Table {...getTableProps()} aria-label="Mentor progress">
                <TableHead>
                  <TableRow>
                    {headers.map((header) => {
                      const { key, ...props } = getHeaderProps({ header })
                      return <TableHeader key={key} {...props}>{header.header}</TableHeader>
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.slice(0, MENTORS_SHOWN).map((row) => {
                    const { key, ...props } = getRowProps({ row })
                    const [name, cohorts, mentees, progress] = row.cells.map((cell) => cell.value)
                    return (
                      <TableRow key={key} {...props}>
                        <TableCell>{name}</TableCell>
                        <TableCell>{cohorts}</TableCell>
                        <TableCell>{mentees}</TableCell>
                        <TableCell><ProgressCell name={name} value={progress} /></TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DataTable>
      )}

      {mentors && mentors.length > MENTORS_SHOWN && (
        <p className="county-home__note">Showing {MENTORS_SHOWN} of {mentors.length.toLocaleString()} mentors.</p>
      )}
    </section>
  )
}

// ---- Recent updates ----

function getUpdates(feedback: CountyFeedbackRecord[] | null, challenges: CountyChallengeRecord[] | null) {
  return [
    ...(feedback ?? []).map((item) => ({
      id: `feedback-${item.id}`,
      kind: 'Feedback',
      title: item.subject,
      status: item.status,
      date: item.createdAt,
      detail: formatLabel(item.category),
    })),
    ...(challenges ?? []).map((item) => ({
      id: `challenge-${item.id}`,
      kind: 'Challenge',
      title: item.title,
      status: item.status,
      date: item.createdAt,
      detail: `${formatLabel(item.priority)} priority`,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, UPDATES_SHOWN)
}

function RecentUpdates({ data, onNavigate }: { data: OverviewData; onNavigate: (path: string) => void }) {
  const updates = getUpdates(data.feedback, data.challenges)
  const missing = [data.feedback === null && 'Feedback', data.challenges === null && 'Challenges'].filter(Boolean)

  return (
    <section className="county-home__panel">
      <div className="county-home__panel-header">
        <div>
          <h2>Recent updates</h2>
          <p>Latest feedback and challenges in the county.</p>
        </div>
        <Button kind="ghost" size="sm" renderIcon={ArrowRight} onClick={() => onNavigate(paths.feedback)}>
          View all
        </Button>
      </div>

      {missing.length > 0 && <p className="county-home__empty">{missing.join(' and ')} could not be loaded.</p>}

      {updates.length > 0 ? (
        <ul className="county-home__updates">
          {updates.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <span>{item.kind} · {item.detail} · {formatDate(item.date)}</span>
              </div>
              <Tag type={statusTags[item.status] ?? 'gray'} size="sm">{formatLabel(item.status)}</Tag>
            </li>
          ))}
        </ul>
      ) : (
        missing.length === 0 && (
          <p className="county-home__empty">Nothing yet. New feedback and challenges will show here.</p>
        )
      )}
    </section>
  )
}

// ---- Page ----

function LoadingOverview() {
  return (
    <div className="county-home__grid" role="status" aria-label="Loading the overview">
      {[4, 4, 5, 5].map((lines, index) => (
        <div className="county-home__panel county-home__panel--loading" key={index}>
          <SkeletonText heading width="40%" />
          <SkeletonText paragraph lineCount={lines} />
        </div>
      ))}
    </div>
  )
}

function OverviewPage({ title, onNavigate }: OverviewPageProps) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const userId = user?.id ?? ''
  const assignmentId = findCountyAssignmentId(user)
  const countyId = findCountyId(user)
  const placeName = user?.places
    ?.find((place) => place.organizationAssignmentId === assignmentId)
    ?.place?.name?.trim()

  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; data: OverviewData } | null>(null)

  const requestKey = `${assignmentId}:${reloadKey}`
  // The numbers already on the page stay visible while they refresh.
  const data = loaded?.key.startsWith(`${assignmentId}:`) ? loaded.data : null
  const refreshing = loaded?.key !== requestKey

  useEffect(() => {
    if (!assignmentId || !countyId) return
    let cancelled = false

    void loadOverview(assignmentId, countyId, userId).then((result) => {
      if (!cancelled) setLoaded({ key: requestKey, data: result })
    })

    return () => {
      cancelled = true
    }
  }, [assignmentId, countyId, userId, requestKey])

  const someFailed = data !== null && Object.values(data).some((value) => value === null)

  return (
    <div className="county-home">
      <header className="county-home__header">
        <div>
          <h1>{placeName ? `${placeName.replace(/ county$/i, '')} County` : title}</h1>
          <p>What needs your attention, and how mentorship is going in the county.</p>
        </div>

        {assignmentId && (
          <div className="county-home__refresh">
            {data && (
              <span className="county-home__muted">
                Updated {data.updatedAt.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <Button
              kind="tertiary"
              size="md"
              renderIcon={Renew}
              disabled={refreshing}
              onClick={() => setReloadKey((key) => key + 1)}
            >
              {refreshing ? 'Loading...' : 'Refresh'}
            </Button>
          </div>
        )}
      </header>

      {!assignmentId && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="No county assigned"
          subtitle="Your account has no active County Mentor role for a county. Ask the system administrator to add it."
        />
      )}

      {someFailed && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="Some information could not be loaded"
          subtitle="Use Refresh to try again."
        />
      )}

      {assignmentId && !data && <LoadingOverview />}

      {data && (
        <div className="county-home__grid">
          <div className="county-home__actions">
            <ActionList data={data} onNavigate={onNavigate} />
          </div>
          <TotalTiles data={data} onNavigate={onNavigate} />
          <MentorProgress data={data} onNavigate={onNavigate} />
          <RecentUpdates data={data} onNavigate={onNavigate} />
        </div>
      )}
    </div>
  )
}

export default OverviewPage
