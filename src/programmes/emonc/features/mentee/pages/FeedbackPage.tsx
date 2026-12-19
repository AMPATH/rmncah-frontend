import { useMemo, useState } from 'react'
import { Button, InlineNotification, Search, Select, SelectItem } from '@carbon/react'
import { Chat, Checkmark, Time } from '@carbon/icons-react'

import FeedbackForm from '../components/feedback/FeedbackForm'
import MenteeLoadState from '../components/MenteeLoadState'
import { Empty, Kpi, PageHeader, Panel, Status } from '../components/ui/MenteeUi'
import { formatDate, type Tone } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import {
  feedbackCategories,
  getMenteeFeedback,
  getMenteeTraining,
  sendFeedback,
  updateFeedback,
  type FeedbackCategory,
  type FeedbackStatus,
  type NewFeedback,
} from '../services/mentee.service.ts'

interface FeedbackPageProps {
  title: string
}

async function loadFeedbackPage() {
  const [feedback, training] = await Promise.all([getMenteeFeedback(), getMenteeTraining()])
  const modules = training.modules
  return { feedback, modules }
}

const statusTone: Record<FeedbackStatus, Tone> = {
  Sent: 'gray',
  'Under review': 'amber',
  Replied: 'green',
  Closed: 'blue',
}

function FeedbackPage({ title }: FeedbackPageProps) {
  const { data, loading, error, reload } = useMenteeData(loadFeedbackPage)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<'All' | FeedbackCategory>('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const feedback = useMemo(() => data?.feedback ?? [], [data])

  const filteredFeedback = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()
    return feedback.filter((item) => {
      const matchesSearch =
        item.subject.toLowerCase().includes(normalizedSearch) ||
        item.description.toLowerCase().includes(normalizedSearch) ||
        item.moduleTitle.toLowerCase().includes(normalizedSearch)
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory
      return matchesSearch && matchesCategory
    })
  }, [feedback, searchTerm, selectedCategory])

  const selected = feedback.find((item) => item.id === selectedId) ?? null
  const editing = feedback.find((item) => item.id === editingId) ?? null

  async function handleSend(newFeedback: NewFeedback) {
    await sendFeedback(newFeedback)
    setNotice('Feedback sent. You will see the reply here once it has been reviewed.')
    await reload()
  }

  async function handleSave(changes: NewFeedback) {
    if (!editing) return
    await updateFeedback(editing.id, changes)
    setEditingId(null)
    setNotice('Your changes were saved.')
    await reload()
  }

  const header = <PageHeader title={title} subtitle="Tell your programme how your training is going, and read the replies you receive." />

  if (!data) {
    return (
      <div className="mws-page">
        {header}
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="feedback" />
      </div>
    )
  }

  const count = (status: FeedbackStatus) => feedback.filter((item) => item.status === status).length

  return (
    <div className="mws-page">
      {header}

      <section className="mws-kpis" aria-label="Summary">
        <Kpi icon={<Chat size={16} />} label="Feedback sent" value={feedback.length} sub="All time" />
        <Kpi icon={<Time size={16} />} label="Waiting" value={count('Sent') + count('Under review')} sub="Not replied to yet" />
        <Kpi icon={<Checkmark size={16} />} label="Replied" value={count('Replied') + count('Closed')} sub="Read the replies below" />
      </section>

      {notice && (
        <InlineNotification
          className="mws-notice"
          kind="success"
          lowContrast
          title="Done."
          subtitle={notice}
          onCloseButtonClick={() => setNotice(null)}
        />
      )}

      <div className="mws-columns">
        <Panel id="mentee-feedback-list" title="My feedback" count={filteredFeedback.length}>
          <div className="mws-toolbar">
            <Search
              size="md"
              labelText="Search feedback"
              placeholder="Search subject, text or module"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <Select
              id="mentee-feedback-filter"
              labelText="Feedback category"
              size="md"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value as 'All' | FeedbackCategory)}
            >
              <SelectItem value="All" text="All feedback" />
              {feedbackCategories.map((option) => (
                <SelectItem key={option.value} value={option.value} text={option.label} />
              ))}
            </Select>
          </div>

          {filteredFeedback.length === 0 ? (
            <Empty title={feedback.length === 0 ? 'No feedback sent yet' : 'No feedback found'}>
              <p>
                {feedback.length === 0
                  ? data.modules.length > 0
                    ? 'Use the form to tell your programme how your training is going.'
                    : 'You can send feedback once your cohort has been given a module.'
                  : 'Try another search or category.'}
              </p>
            </Empty>
          ) : (
            <div className="mws-table-wrap">
              <table className="mws-table">
                <thead>
                  <tr>
                    <th scope="col">Subject</th>
                    <th scope="col">Module</th>
                    <th scope="col">Sent</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFeedback.map((item) => (
                    <tr key={item.id} className={item.id === selectedId ? 'mws-table__row--selected' : undefined}>
                      <td>
                        <button
                          type="button"
                          className="mws-link-button"
                          aria-pressed={item.id === selectedId}
                          onClick={() => setSelectedId(item.id === selectedId ? null : item.id)}
                        >
                          {item.subject}
                        </button>
                        <span className="mws-row-title__meta">{item.categoryLabel}</span>
                      </td>
                      <td>{item.moduleTitle}</td>
                      <td className="mws-table__nowrap">{formatDate(item.sentAt, 'short')}</td>
                      <td>
                        <Status tone={statusTone[item.status]}>{item.status}</Status>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {selected && (
            <div className="mws-detail" aria-live="polite">
              <div className="mws-split">
                <h3 className="mws-detail__title">{selected.subject}</h3>
                {selected.status === 'Sent' && (
                  <Button kind="ghost" size="sm" onClick={() => setEditingId(selected.id)}>
                    Edit
                  </Button>
                )}
              </div>
              <p className="mws-detail__text">{selected.description}</p>
              <ol className="mws-timeline">
                {selected.reply && (
                  <li className="mws-timeline__item--done">
                    <strong>Reply{selected.repliedBy ? ` from ${selected.repliedBy}` : ''}</strong>{' '}
                    <span>· {formatDate(selected.repliedAt, 'short')}</span>
                    <p>{selected.reply}</p>
                  </li>
                )}
                <li>
                  <strong>Sent</strong> <span>· {formatDate(selected.sentAt, 'short')}</span>
                  <p>
                    About {selected.moduleTitle}
                    {selected.cohortName ? ` (${selected.cohortName})` : ''}.
                    {selected.status === 'Sent' ? ' You can change it until someone starts reviewing it.' : ''}
                  </p>
                </li>
              </ol>
            </div>
          )}
        </Panel>

        <Panel id="mentee-feedback-form" title={editing ? 'Change your feedback' : 'Send feedback'}>
          {data.modules.length === 0 ? (
            <Empty title="Not yet">
              <p>You can send feedback once your cohort has been given a module.</p>
            </Empty>
          ) : editing ? (
            <FeedbackForm
              key={editing.id}
              modules={data.modules}
              editing={editing}
              onSend={handleSave}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <FeedbackForm modules={data.modules} onSend={handleSend} />
          )}
        </Panel>
      </div>
    </div>
  )
}

export default FeedbackPage
