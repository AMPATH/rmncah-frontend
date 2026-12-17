import { useState } from 'react'
import { Button, InlineNotification } from '@carbon/react'
import { Add, Checkmark, Time, WarningAlt } from '@carbon/icons-react'

import SupportForm from '../components/support/SupportForm'
import SupportTasks from '../components/support/SupportTasks'
import MentorTransfer from '../components/support/MentorTransfer'
import MenteeLoadState from '../components/MenteeLoadState'
import { Empty, Kpi, PageHeader, Panel, Status } from '../components/ui/MenteeUi'
import { formatDate, supportTone } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import { useMenteeFacilities, type MenteeFacility } from '../hooks/useMenteeFacilities'
import { getMenteeOverview, getMenteeTraining } from '../services/mentee.service.ts'
import { getMentorTransfers, requestMentorTransfer, type TransferReason } from '../services/transfer.service.ts'
import {
  getSupportRequests,
  getSupportTasks,
  sendSupportRequest,
  submitSupportTask,
  supportPriorities,
  updateSupportRequest,
  type NewSupportRequest,
  type SupportTask,
} from '../services/support.service.ts'

interface ChallengesPageProps {
  title: string
}

async function loadChallengesPage() {
  const [requests, training, profile, tasks, transfers] = await Promise.allSettled([
    getSupportRequests(),
    getMenteeTraining(),
    getMenteeOverview(),
    getSupportTasks(),
    getMentorTransfers(),
  ])
  if (requests.status === 'rejected') throw requests.reason
  return {
    requests: requests.value,
    tasks: tasks.status === 'fulfilled' ? tasks.value : null,
    training: training.status === 'fulfilled' ? training.value : { cohorts: [], modules: [] },
    profileFacilityId: profile.status === 'fulfilled' ? profile.value.facilityId : null,
    profileFacilityName: profile.status === 'fulfilled' ? profile.value.facilityName : null,
    mentorName: profile.status === 'fulfilled' ? (profile.value.mentor?.name ?? null) : null,
    cohortName: profile.status === 'fulfilled' ? (profile.value.cohort?.name ?? null) : null,
    transfers: transfers.status === 'fulfilled' ? transfers.value : null,
  }
}

function ChallengesPage({ title }: ChallengesPageProps) {
  const { data, loading, error, reload } = useMenteeData(loadChallengesPage)
  const placeFacilities = useMenteeFacilities()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const header = (
    <PageHeader
      eyebrow="Help from your programme"
      title={title}
      subtitle="Report a challenge that gets in the way of your training, and follow what is done about it."
      actions={
        editingId ? (
          <Button size="md" renderIcon={Add} onClick={() => setEditingId(null)}>
            Report a challenge
          </Button>
        ) : undefined
      }
    />
  )

  if (!data) {
    return (
      <div className="mws-page">
        {header}
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="challenges" />
      </div>
    )
  }

  const { requests, tasks, training } = data
  // The mentee's own places, else the facility on their profile.
  const facilities: MenteeFacility[] =
    placeFacilities.length > 0
      ? placeFacilities
      : data.profileFacilityId
        ? [{ id: data.profileFacilityId, name: data.profileFacilityName ?? 'Your facility' }]
        : []
  const facilityName = (id: string, fallback: string) =>
    fallback || facilities.find((facility) => facility.id === id)?.name || 'Your facility'

  const selected = requests.find((item) => item.id === selectedId) ?? null
  const editing = requests.find((item) => item.id === editingId) ?? null
  const count = (stage: 'waiting' | 'open' | 'done') => requests.filter((item) => item.stage === stage).length

  async function handleSend(request: NewSupportRequest) {
    const created = await sendSupportRequest(request)
    setNotice('Your challenge was sent. Your county mentor will follow it up.')
    setSelectedId(created.id)
    await reload()
  }

  async function handleTask(task: SupportTask, notes: string) {
    await submitSupportTask(task.id, notes)
    setNotice('Your task was sent to your mentor for review.')
    await reload()
  }

  async function handleTransfer(reason: TransferReason, description: string) {
    await requestMentorTransfer(reason, description)
    setNotice('Your request to change mentor was sent to your county mentor.')
    await reload()
  }

  async function handleSave(request: NewSupportRequest) {
    if (!editing) return
    await updateSupportRequest(editing.id, request)
    setEditingId(null)
    setNotice('Your changes were saved.')
    await reload()
  }

  return (
    <div className="mws-page">
      {header}

      <section className="mws-kpis" aria-label="Summary">
        <Kpi icon={<Time size={16} />} label="Waiting" value={count('waiting')} sub="Not picked up yet" />
        <Kpi icon={<WarningAlt size={16} />} label="Being worked on" value={count('open')} sub="Picked up by your mentor" />
        <Kpi icon={<Checkmark size={16} />} label="Closed" value={count('done')} sub="Resolved or closed" />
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
        <Panel id="mentee-support-list" title="My challenges" count={requests.length}>
          {requests.length === 0 ? (
            <Empty title="No challenges yet">
              <p>When something gets in the way of your training, report it with the form.</p>
            </Empty>
          ) : (
            <div className="mws-table-wrap">
              <table className="mws-table">
                <thead>
                  <tr>
                    <th scope="col">Challenge</th>
                    <th scope="col">About</th>
                    <th scope="col">Reported</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((item) => (
                    <tr key={item.id} className={item.id === selectedId ? 'mws-table__row--selected' : undefined}>
                      <td>
                        <button
                          type="button"
                          className="mws-link-button"
                          aria-pressed={item.id === selectedId}
                          onClick={() => setSelectedId(item.id === selectedId ? null : item.id)}
                        >
                          {item.title}
                        </button>
                        <span className="mws-row-title__meta">{item.categoryLabel}</span>
                      </td>
                      <td>{item.moduleTitle || facilityName(item.facilityId, item.facilityName)}</td>
                      <td className="mws-table__nowrap">{formatDate(item.reportedAt, 'short')}</td>
                      <td>
                        <Status tone={supportTone[item.stage]}>{item.status}</Status>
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
                <h3 className="mws-detail__title">{selected.title}</h3>
                {selected.editable && (
                  <Button kind="ghost" size="sm" onClick={() => setEditingId(selected.id)}>
                    Edit
                  </Button>
                )}
              </div>
              <p className="mws-detail__text">{selected.description}</p>
              <p className="mws-row-title__meta mws-detail__meta">
                {facilityName(selected.facilityId, selected.facilityName)}
                {selected.cohortName ? ` · ${selected.cohortName}` : ''}
                {selected.moduleTitle ? ` · ${selected.moduleTitle}` : ''}
                {' · '}
                {supportPriorities.find((option) => option.value === selected.priority)?.label} urgency
              </p>
              <h4 className="mws-panel__section-label">What&apos;s been done</h4>
              <ol className="mws-timeline">
                {selected.resolvedAt && (
                  <li className="mws-timeline__item--done">
                    <strong>{selected.status}</strong> <span>· {formatDate(selected.resolvedAt, 'short')}</span>
                    {selected.resolution && <p>{selected.resolution}</p>}
                  </li>
                )}
                {selected.reviewedAt && (
                  <li className="mws-timeline__item--open">
                    <strong>Looked at by your mentor</strong> <span>· {formatDate(selected.reviewedAt, 'short')}</span>
                    {selected.reviewNotes && <p>{selected.reviewNotes}</p>}
                  </li>
                )}
                <li>
                  <strong>Reported</strong> <span>· {formatDate(selected.reportedAt, 'short')}</span>
                  <p>
                    {selected.editable
                      ? 'Nobody has picked this up yet. You can still change it.'
                      : 'You reported this challenge.'}
                  </p>
                </li>
              </ol>
            </div>
          )}
        </Panel>

        <Panel id="mentee-support-form" title={editing ? 'Change your challenge' : 'Report a challenge'}>
          {facilities.length === 0 ? (
            <Empty title="Not available">
              <p>Your facility could not be found, so a challenge can&apos;t be sent from here yet.</p>
            </Empty>
          ) : editing ? (
            <SupportForm
              key={editing.id}
              facilities={facilities}
              cohorts={training.cohorts}
              modules={training.modules}
              editing={editing}
              onSend={handleSave}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <SupportForm facilities={facilities} cohorts={training.cohorts} modules={training.modules} onSend={handleSend} />
          )}
        </Panel>
      </div>

      <div className="mws-columns mws-section-gap">
        {tasks === null ? (
          <Panel id="mentee-support-tasks" title="Tasks given to you">
            <Empty title="Not available">
              <p>Your tasks could not be loaded.</p>
            </Empty>
          </Panel>
        ) : (
          <SupportTasks tasks={tasks} onSubmit={handleTask} />
        )}
        <MentorTransfer
          transfers={data.transfers}
          mentorName={data.mentorName}
          cohortName={data.cohortName}
          onRequest={handleTransfer}
        />
      </div>
    </div>
  )
}

export default ChallengesPage
