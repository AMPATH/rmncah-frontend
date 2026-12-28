import { useEffect, useState } from 'react'
import { InlineNotification, Tab, TabList, TabPanel, TabPanels, Tabs, Tag } from '@carbon/react'

import ChallengeDetails from '../components/feedback/ChallengeDetails'
import FeedbackDetails from '../components/feedback/FeedbackDetails'
import { RecordLink, Trail } from '../components/shared/DetailParts'
import { formatDate, formatLabel, personName } from '../components/shared/labels'
import { PageHeader, PageStatus, PriorityTag, StatTiles, StatusTag } from '../components/shared/PageParts'
import RecordTable from '../components/shared/RecordTable'
import { countyChallengesApi } from '../services/county-challenges.api'
import { countyFeedbackApi } from '../services/county-feedback.api'
import { countyOverviewApi } from '../services/county-overview.api'
import type { CountyChallengeRecord, CountyFeedbackRecord } from '../types/feedback.types'

const CHALLENGES_TAB = 1

const priorityOrder = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 }

const isFeedbackWaiting = (item: CountyFeedbackRecord) => ['SUBMITTED', 'UNDER_REVIEW'].includes(item.status)
const isChallengeOpen = (item: CountyChallengeRecord) => !['RESOLVED', 'CLOSED', 'REJECTED'].includes(item.status)

interface Records {
  feedback: CountyFeedbackRecord[] | null
  challenges: CountyChallengeRecord[] | null
  // Challenges with a follow-up action waiting for review.
  toCheck: string[] | null
  errors: string[]
}

// What still needs an answer comes first, then the newest.
function waitingFirst<T extends { createdAt: string }>(items: T[], isWaiting: (item: T) => boolean): T[] {
  return [...items].sort(
    (a, b) => Number(isWaiting(b)) - Number(isWaiting(a)) || b.createdAt.localeCompare(a.createdAt),
  )
}

async function loadRecords(): Promise<Records> {
  const errors: string[] = []
  // One list still shows when another can't be loaded.
  const orNull = <T,>(name: string, request: Promise<T>): Promise<T | null> =>
    request.catch((error: unknown) => {
      errors.push(`${name}: ${error instanceof Error ? error.message : 'could not be loaded'}`)
      return null
    })

  const [feedback, challenges, toCheck] = await Promise.all([
    orNull('Feedback', countyFeedbackApi.getAll()),
    orNull('Challenges', countyChallengesApi.getAll()),
    orNull('Follow-up actions', countyOverviewApi.getChallengesWithActionsToReview()),
  ])
  return { feedback, challenges, toCheck, errors }
}

function FeedbackPage({ title }: { title: string }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<{ key: number; records: Records } | null>(null)
  const [open, setOpen] = useState<{ kind: 'feedback' | 'challenge'; id: string } | null>(null)
  const [notice, setNotice] = useState('')
  // The overview links here with ?tab=challenges.
  const [tab, setTab] = useState(() =>
    new URLSearchParams(window.location.search).get('tab') === 'challenges' ? CHALLENGES_TAB : 0,
  )

  useEffect(() => {
    let cancelled = false
    void loadRecords().then((records) => {
      if (!cancelled) setLoaded({ key: reloadKey, records })
    })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const reload = () => setReloadKey((key) => key + 1)
  const records = loaded?.records ?? null
  const feedback = records?.feedback ?? []
  const challenges = records?.challenges ?? []
  const toCheck = records?.toCheck ?? []

  const openFeedback = open?.kind === 'feedback' ? feedback.find((item) => item.id === open.id) : undefined
  const openChallenge = open?.kind === 'challenge' ? challenges.find((item) => item.id === open.id) : undefined
  const isOpen = Boolean(openFeedback ?? openChallenge)

  function handleOpen(kind: 'feedback' | 'challenge', id: string) {
    setNotice('')
    setOpen({ kind, id })
  }

  function handleSaved(message: string) {
    setNotice(message)
    reload()
  }

  const count = (list: unknown[] | null | undefined, value: number) => (list ? value : '–')

  return (
    <div className="county-page">
      {isOpen && (
        <Trail
          steps={[
            { label: title, onClick: () => setOpen(null) },
            { label: openFeedback?.subject ?? openChallenge?.title ?? '', onClick: () => {} },
          ]}
        />
      )}
      {notice && (
        <InlineNotification kind="success" role="status" lowContrast title={notice} onCloseButtonClick={() => setNotice('')} />
      )}

      {/* The lists stay in the page while a record is open, so their search and filters are kept. */}
      <div hidden={isOpen}>
        <PageHeader
          title={title}
          description="Answer feedback, and follow problems until they are resolved."
          loading={loaded?.key !== reloadKey}
          onRefresh={reload}
        />
        {records?.errors.length ? (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="Some information could not be loaded"
            subtitle={records.errors.join('. ')}
          />
        ) : null}

        {!records ? (
          <PageStatus error="" hasData={false} />
        ) : (
          <>
            <StatTiles
              label="Feedback and challenge totals"
              stats={[
                {
                  label: 'Feedback to answer',
                  value: count(records.feedback, feedback.filter(isFeedbackWaiting).length),
                  detail: `Out of ${feedback.length.toLocaleString()} received`,
                },
                {
                  label: 'Open challenges',
                  value: count(records.challenges, challenges.filter(isChallengeOpen).length),
                  detail: `Out of ${challenges.length.toLocaleString()} reported`,
                },
                {
                  label: 'High or critical',
                  value: count(
                    records.challenges,
                    challenges.filter((item) => isChallengeOpen(item) && ['HIGH', 'CRITICAL'].includes(item.priority)).length,
                  ),
                  detail: 'Open challenges',
                },
                { label: 'Actions to check', value: count(records.toCheck, toCheck.length), detail: 'Finished work sent to you' },
              ]}
            />

            <Tabs selectedIndex={tab} onChange={({ selectedIndex }) => setTab(selectedIndex)}>
              <TabList aria-label="Feedback and challenges">
                <Tab>{`Feedback (${count(records.feedback, feedback.length)})`}</Tab>
                <Tab>{`Challenges (${count(records.challenges, challenges.length)})`}</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <RecordTable
                    title="Feedback"
                    rows={waitingFirst(feedback, isFeedbackWaiting)}
                    rowId={(item) => item.id}
                    searchText={(item) => `${item.subject} ${item.description} ${personName(item.submittedBy)} ${item.cohort?.name ?? ''}`}
                    empty={records.feedback ? 'No feedback yet.' : 'Feedback could not be loaded.'}
                    filters={[
                      { key: 'category', all: 'All categories', value: (item) => formatLabel(item.category) },
                      { key: 'status', all: 'All statuses', value: (item) => formatLabel(item.status) },
                    ]}
                    columns={[
                      {
                        key: 'subject',
                        header: 'Subject',
                        value: (item) => item.subject,
                        cell: (item) => (
                          <span className="county-table__name">
                            <RecordLink onClick={() => handleOpen('feedback', item.id)}>{item.subject}</RecordLink>
                            <span>{formatLabel(item.category)}</span>
                          </span>
                        ),
                      },
                      { key: 'from', header: 'From', value: (item) => personName(item.submittedBy) },
                      { key: 'cohort', header: 'Cohort', value: (item) => item.cohort?.name ?? null, cell: (item) => item.cohort?.name ?? '–' },
                      { key: 'sent', header: 'Sent', value: (item) => item.createdAt, cell: (item) => formatDate(item.createdAt) },
                      {
                        key: 'status',
                        header: 'Status',
                        onPhone: true,
                        value: (item) => formatLabel(item.status),
                        cell: (item) => <StatusTag status={item.status} />,
                      },
                    ]}
                  />
                </TabPanel>
                <TabPanel>
                  <RecordTable
                    title="Challenges"
                    rows={waitingFirst(challenges, (item) => isChallengeOpen(item) || toCheck.includes(item.id))}
                    rowId={(item) => item.id}
                    searchText={(item) => `${item.title} ${item.description} ${personName(item.reportedBy)} ${item.facility?.name ?? ''}`}
                    empty={records.challenges ? 'No challenges reported yet.' : 'Challenges could not be loaded.'}
                    filters={[
                      { key: 'priority', all: 'All priorities', value: (item) => formatLabel(item.priority) },
                      { key: 'status', all: 'All statuses', value: (item) => formatLabel(item.status) },
                      { key: 'actions', all: 'Any action', value: (item) => (toCheck.includes(item.id) ? 'Action to check' : '') },
                    ]}
                    columns={[
                      {
                        key: 'title',
                        header: 'Challenge',
                        value: (item) => item.title,
                        cell: (item) => (
                          <span className="county-table__name">
                            <RecordLink onClick={() => handleOpen('challenge', item.id)}>{item.title}</RecordLink>
                            <span>{[formatLabel(item.category), item.facility?.name].filter(Boolean).join(' · ')}</span>
                            {toCheck.includes(item.id) && <Tag type="red" size="sm">Action to check</Tag>}
                          </span>
                        ),
                      },
                      { key: 'from', header: 'Reported by', value: (item) => personName(item.reportedBy) },
                      {
                        key: 'priority',
                        header: 'Priority',
                        value: (item) => priorityOrder[item.priority],
                        cell: (item) => <PriorityTag priority={item.priority} />,
                      },
                      { key: 'reported', header: 'Reported', value: (item) => item.createdAt, cell: (item) => formatDate(item.createdAt) },
                      {
                        key: 'status',
                        header: 'Status',
                        onPhone: true,
                        value: (item) => formatLabel(item.status),
                        cell: (item) => <StatusTag status={item.status} />,
                      },
                    ]}
                  />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>

      {openFeedback && <FeedbackDetails key={openFeedback.id} record={openFeedback} onSaved={handleSaved} />}
      {openChallenge && (
        <ChallengeDetails key={openChallenge.id} record={openChallenge} onSaved={handleSaved} onActionReviewed={reload} />
      )}
    </div>
  )
}

export default FeedbackPage
