import { useEffect, useMemo, useState } from 'react'
import { Button, InlineNotification, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'

import { useAuth } from '../../../../../app/auth/hooks/useAuth'
import { RecordLink, Trail } from '../../county-mentor/components/shared/DetailParts'
import { PageHeader, PriorityTag, StatTiles, StatusTag } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import { formatDate, formatLabel } from '../../county-mentor/components/shared/labels'
import ActionDetails from '../components/feedback/ActionDetails'
import ActionTag from '../components/feedback/ActionTag'
import ChallengeDetails from '../components/feedback/ChallengeDetails'
import ChallengeForm from '../components/feedback/ChallengeForm'
import FeedbackDetails from '../components/feedback/FeedbackDetails'
import FeedbackForm from '../components/feedback/FeedbackForm'
import { ACTION_STATUS, isOverdue, isToDo, isUnsolved, isWaiting, PRIORITIES } from '../components/feedback/supportHelpers'
import MentorPageStatus from '../components/shared/MentorPageStatus'
import { useMentorData } from '../hooks/useMentorData'
import { getMentorSupport } from '../services/mentor-support.service'

const TABS = { challenge: 0, feedback: 1, action: 2 }
type Kind = keyof typeof TABS

// The lists come sorted from the backend. This only moves what is still open to the top.
const openFirst = <T,>(items: T[], isOpen: (item: T) => boolean) => [...items].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)))

// Problems and feedback the Mentor sends to the County Mentor, and the work that comes back.
function FeedbackPage({ title }: { title: string }) {
  const { state } = useAuth()
  const user = state.status === 'signedIn' ? state.user : null
  const { assignmentId, data, error, loading, reload } = useMentorData(getMentorSupport)

  const [tab, setTab] = useState(0)
  const [open, setOpen] = useState<{ kind: Kind; id: string } | null>(null)
  const [form, setForm] = useState<{ kind: 'challenge' | 'feedback'; id?: string } | null>(null)
  const [notice, setNotice] = useState('')

  // The County Mentor may have answered while the Mentor was away from the page.
  // Not while the Mentor may be writing something.
  const isWriting = form !== null || open?.kind === 'action'
  useEffect(() => {
    if (isWriting) return
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [isWriting, reload])

  const challenges = data?.challenges ?? []
  const feedback = data?.feedback ?? []
  const actions = data?.actions ?? []
  const cohorts = data?.cohorts ?? []

  // Where the Mentor works, and where their cohorts are.
  const facilities = useMemo(() => {
    const own = (user?.places ?? [])
      .filter((item) => item.level === 'FACILITY' && item.roles.some((role) => role.code === 'MENTOR' && role.module === 'EMONC'))
      .map((item) => item.place)
    const all = [...own, ...(data?.cohorts ?? []).map((cohort) => cohort.facility)].filter((place) => place !== null)
    return [...new Map(all.map((place) => [place.id, { id: place.id, name: place.name }])).values()]
  }, [user, data])

  const find = <T extends { id: string }>(kind: Kind, items: T[]) => (open?.kind === kind ? items.find((item) => item.id === open.id) : undefined)
  const openChallenge = find('challenge', challenges)
  const openFeedback = find('feedback', feedback)
  const openAction = find('action', actions)
  const openTitle = openChallenge?.title ?? openFeedback?.subject ?? openAction?.title

  function handleOpen(kind: Kind, id: string) {
    setNotice('')
    setOpen({ kind, id })
  }

  function handleSaved(message: string) {
    // Show the list that has the new record.
    if (form && !form.id) setTab(TABS[form.kind])
    setForm(null)
    setNotice(message)
    reload()
  }

  const count = (list: unknown[] | null | undefined, value: number) => (list ? value : '–')
  const overdue = actions.filter(isOverdue).length

  return (
    <div className="county-page">
      {openTitle !== undefined && (
        <Trail steps={[{ label: title, onClick: () => setOpen(null) }, { label: openTitle, onClick: () => {} }]} />
      )}
      {notice && (
        <InlineNotification kind="success" role="status" lowContrast title={notice} onCloseButtonClick={() => setNotice('')} />
      )}

      {/* The lists stay in the page while a record is open, so their search and filters are kept. */}
      <div hidden={openTitle !== undefined}>
        <PageHeader
          title={title}
          description="Tell your County Mentor about problems, and see the answers."
          loading={loading}
          onRefresh={reload}
          action={
            data && (
              <>
                <Button kind="tertiary" size="md" onClick={() => setForm({ kind: 'feedback' })}>Send feedback</Button>
                <Button size="md" onClick={() => setForm({ kind: 'challenge' })}>Report a challenge</Button>
              </>
            )
          }
        />
        <MentorPageStatus assignmentId={assignmentId} error={error} hasData={data !== null} warnings={data?.warnings} />
        {data && (
          <>
            <StatTiles
              label="Feedback and support totals"
              stats={[
                {
                  label: 'Open challenges',
                  value: count(data.challenges, challenges.filter(isUnsolved).length),
                  detail: `Out of ${challenges.length} reported`,
                },
                {
                  label: 'Resolved challenges',
                  value: count(data.challenges, challenges.filter((item) => ['RESOLVED', 'CLOSED'].includes(item.status)).length),
                  detail: 'Including closed ones',
                },
                {
                  label: 'Feedback not answered',
                  value: count(data.feedback, feedback.filter(isWaiting).length),
                  detail: `Out of ${feedback.length} sent`,
                },
                {
                  label: 'Actions to do',
                  value: count(data.actions, actions.filter(isToDo).length),
                  detail: overdue ? `${overdue} overdue` : 'Given by your County Mentor',
                },
              ]}
            />
            <Tabs selectedIndex={tab} onChange={({ selectedIndex }) => setTab(selectedIndex)}>
              <TabList aria-label="Feedback and support">
                <Tab>{`Challenges (${count(data.challenges, challenges.length)})`}</Tab>
                <Tab>{`Feedback (${count(data.feedback, feedback.length)})`}</Tab>
                <Tab>{`Actions (${count(data.actions, actions.length)})`}</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <RecordTable
                    title="Challenges you reported"
                    rows={openFirst(challenges, isUnsolved)}
                    rowId={(item) => item.id}
                    searchText={(item) => `${item.title} ${item.description} ${item.facility?.name ?? ''} ${item.cohort?.name ?? ''}`}
                    empty={data.challenges ? 'Nothing reported yet. Use "Report a challenge" when something stops the training or the care.' : 'Challenges could not be loaded.'}
                    filters={[
                      { key: 'priority', all: 'All priorities', value: (item) => formatLabel(item.priority) },
                      { key: 'status', all: 'All statuses', value: (item) => formatLabel(item.status) },
                    ]}
                    columns={[
                      {
                        key: 'title',
                        header: 'Challenge',
                        value: (item) => item.title,
                        cell: (item) => (
                          <div className="county-table__name">
                            <RecordLink onClick={() => handleOpen('challenge', item.id)}>{item.title}</RecordLink>
                            <span>{formatLabel(item.category)}</span>
                          </div>
                        ),
                      },
                      {
                        key: 'place',
                        header: 'Facility',
                        value: (item) => item.facility?.name ?? null,
                        cell: (item) => (
                          <div className="county-table__name">
                            {item.facility?.name ?? '–'}
                            {item.cohort && <span>{item.cohort.name}</span>}
                          </div>
                        ),
                      },
                      {
                        key: 'priority',
                        header: 'Priority',
                        value: (item) => PRIORITIES.indexOf(item.priority),
                        cell: (item) => <PriorityTag priority={item.priority} />,
                      },
                      { key: 'reported', header: 'Reported', value: (item) => item.createdAt, cell: (item) => formatDate(item.createdAt) },
                      { key: 'status', header: 'Status', onPhone: true, value: (item) => formatLabel(item.status), cell: (item) => <StatusTag status={item.status} /> },
                    ]}
                  />
                </TabPanel>
                <TabPanel>
                  <RecordTable
                    title="Feedback you sent"
                    rows={openFirst(feedback, isWaiting)}
                    rowId={(item) => item.id}
                    searchText={(item) => `${item.subject} ${item.description} ${item.cohort?.name ?? ''} ${item.trainingModule?.title ?? ''}`}
                    empty={data.feedback ? 'No feedback sent yet. Use "Send feedback" to say how a module is going.' : 'Feedback could not be loaded.'}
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
                          <div className="county-table__name">
                            <RecordLink onClick={() => handleOpen('feedback', item.id)}>{item.subject}</RecordLink>
                            <span>{formatLabel(item.category)}</span>
                          </div>
                        ),
                      },
                      {
                        key: 'module',
                        header: 'Module',
                        value: (item) => item.trainingModule?.title ?? null,
                        cell: (item) => (
                          <div className="county-table__name">
                            {item.trainingModule?.title ?? '–'}
                            {item.cohort && <span>{item.cohort.name}</span>}
                          </div>
                        ),
                      },
                      { key: 'sent', header: 'Sent', value: (item) => item.createdAt, cell: (item) => formatDate(item.createdAt) },
                      { key: 'status', header: 'Status', onPhone: true, value: (item) => formatLabel(item.status), cell: (item) => <StatusTag status={item.status} /> },
                    ]}
                  />
                </TabPanel>
                <TabPanel>
                  <RecordTable
                    title="Actions given to you"
                    rows={openFirst(actions, isToDo)}
                    rowId={(item) => item.id}
                    searchText={(item) => `${item.title} ${item.description} ${item.challenge?.title ?? ''}`}
                    empty={data.actions ? 'No actions. Your County Mentor can give you one to help solve a challenge.' : 'Actions could not be loaded.'}
                    filters={[{ key: 'status', all: 'All statuses', value: (item) => ACTION_STATUS[item.status]?.label ?? '' }]}
                    columns={[
                      {
                        key: 'title',
                        header: 'Action',
                        value: (item) => item.title,
                        cell: (item) => (
                          <div className="county-table__name">
                            <RecordLink onClick={() => handleOpen('action', item.id)}>{item.title}</RecordLink>
                            {item.challenge && <span>For: {item.challenge.title}</span>}
                          </div>
                        ),
                      },
                      { key: 'due', header: 'Due', onPhone: true, value: (item) => item.dueDate, cell: (item) => formatDate(item.dueDate) },
                      {
                        key: 'status',
                        header: 'Status',
                        onPhone: true,
                        value: (item) => ACTION_STATUS[item.status]?.label ?? '',
                        cell: (item) => <div className="county-table__name"><ActionTag action={item} /></div>,
                      },
                    ]}
                  />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>

      {openChallenge && (
        <ChallengeDetails
          key={openChallenge.id}
          record={openChallenge}
          actions={actions.filter((action) => action.challengeId === openChallenge.id)}
          onEdit={() => setForm({ kind: 'challenge', id: openChallenge.id })}
          onOpenAction={(id) => handleOpen('action', id)}
        />
      )}
      {openFeedback && (
        <FeedbackDetails key={openFeedback.id} record={openFeedback} onEdit={() => setForm({ kind: 'feedback', id: openFeedback.id })} />
      )}
      {openAction && <ActionDetails key={openAction.id} action={openAction} onSaved={handleSaved} />}

      {form?.kind === 'challenge' && assignmentId && (
        <ChallengeForm
          record={challenges.find((item) => item.id === form.id)}
          facilities={facilities}
          cohorts={cohorts}
          assignmentId={assignmentId}
          onSaved={handleSaved}
          onClose={() => setForm(null)}
        />
      )}
      {form?.kind === 'feedback' && assignmentId && (
        <FeedbackForm
          record={feedback.find((item) => item.id === form.id)}
          cohorts={cohorts}
          assignmentId={assignmentId}
          onSaved={handleSaved}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  )
}

export default FeedbackPage
