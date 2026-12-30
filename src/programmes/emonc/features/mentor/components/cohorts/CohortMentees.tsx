import { useCallback, useEffect, useState } from 'react'
import { Button, ComboBox, InlineNotification, OverflowMenu, OverflowMenuItem, SkeletonText } from '@carbon/react'

import MenteeHistory from '../../../../components/workflow/MenteeHistory'
import { getMenteeHistory } from '../../../../services/workflow.service.ts'
import { ProgressValue, StatusTag } from '../../../county-mentor/components/shared/PageParts'
import RecordTable from '../../../county-mentor/components/shared/RecordTable'
import { addableMentees } from '../../services/cohortAvailability.ts'
import { getCohortMemberStatuses, pauseMentee, resumeMentee } from '../../services/mentor-cohort-manage.service.ts'
import type { CohortMemberStatus } from '../../services/mentor-cohort-manage.service.ts'
import { addMenteeToCohort, getEligibleMentees, removeMenteeFromCohort } from '../../services/mentor-cohort.service'
import type { Mentee } from '../../services/mentor-cohort.service'
import ConfirmDialog from './ConfirmDialog'
import { errorText } from './cohortHelpers'

interface CohortMenteesProps {
  cohortId: string
  assignmentId: string
  // False once the cohort is completed or cancelled.
  canChange: boolean
  progressByMentee: Record<string, number | null>
  onChanged: () => void
}

type Dialog = { kind: 'history' | 'pause' | 'remove'; member: CohortMemberStatus }

const LEFT_COHORT = ['REMOVED', 'TRANSFERRED']

// The people in a cohort: add, pause, resume or remove them.
function CohortMentees({ cohortId, assignmentId, canChange, progressByMentee, onChanged }: CohortMenteesProps) {
  const [members, setMembers] = useState<CohortMemberStatus[] | null>(null)
  const [free, setFree] = useState<Mentee[] | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [chosen, setChosen] = useState<Mentee | null>(null)
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)

  const loadMembers = useCallback(
    async () =>
      (await getCohortMemberStatuses(cohortId, assignmentId))
        .filter((member) => !LEFT_COHORT.includes(member.status))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [cohortId, assignmentId],
  )

  // Checks the history of every mentee, so it takes longer than the member list.
  const loadFree = useCallback(
    async () => (canChange ? addableMentees(await getEligibleMentees(assignmentId), getMenteeHistory) : []),
    [assignmentId, canChange],
  )

  useEffect(() => {
    let cancelled = false
    const fail = (err: unknown) => {
      if (!cancelled) setError(errorText(err))
    }
    loadMembers()
      .then((list) => {
        if (!cancelled) setMembers(list)
      })
      .catch(fail)
    loadFree()
      .then((list) => {
        if (!cancelled) setFree(list)
      })
      .catch(fail)
    return () => {
      cancelled = true
    }
  }, [loadMembers, loadFree])

  // Shows what was done, then loads both lists again.
  async function finish(done: string) {
    setDialog(null)
    setMessage(done)
    setError('')
    onChanged()
    try {
      const [list, freeList] = await Promise.all([loadMembers(), loadFree()])
      setMembers(list)
      setFree(freeList)
    } catch (err) {
      setError(errorText(err))
    }
  }

  // For changes that are made without asking first.
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await action()
      await finish(done)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd() {
    if (!chosen) return
    await run(() => addMenteeToCohort(cohortId, chosen.id, assignmentId), `${chosen.firstName} ${chosen.lastName} was added to this cohort.`)
    setChosen(null)
  }

  return (
    <div>
      {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Something went wrong" subtitle={error} />}
      {message && <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />}

      {canChange && (
        <div className="county-page__add">
          <ComboBox<Mentee>
            // A new box after each change, so the typed name does not stay behind.
            key={(free ?? []).map((mentee) => mentee.id).join()}
            id="mentee-to-add"
            titleText="Add a mentee"
            placeholder="Type a name or choose from the list"
            items={free ?? []}
            itemToString={(mentee) => (mentee ? `${mentee.firstName} ${mentee.lastName} (${mentee.email})` : '')}
            selectedItem={chosen}
            shouldFilterItem={({ item, inputValue }) =>
              `${item.firstName} ${item.lastName} ${item.email}`.toLowerCase().includes((inputValue ?? '').toLowerCase())
            }
            disabled={busy || !free?.length}
            onChange={({ selectedItem }) => setChosen(selectedItem ?? null)}
          />
          <Button size="md" disabled={busy || !chosen} onClick={() => void handleAdd()}>
            {busy ? 'Saving...' : 'Add mentee'}
          </Button>
          <p>
            {free === null
              ? 'Loading mentees...'
              : free.length === 0
                ? 'No active mentees at your facility are free to add.'
                : 'Only mentees who are not in another cohort are listed.'}
          </p>
        </div>
      )}

      {members ? (
        <RecordTable
          title="Mentees"
          rows={members}
          rowId={(member) => member.menteeId}
          searchText={members.length > 10 ? (member) => `${member.name} ${member.email}` : undefined}
          empty="No mentees in this cohort yet."
          columns={[
            {
              key: 'name',
              header: 'Mentee',
              value: (member) => member.name,
              cell: (member) => (
                <div className="county-table__name">
                  {member.name}
                  <span>{member.email}</span>
                </div>
              ),
            },
            {
              key: 'progress',
              header: 'Progress',
              value: (member) => progressByMentee[member.menteeId] ?? null,
              cell: (member) => <ProgressValue name={member.name} value={progressByMentee[member.menteeId] ?? null} />,
            },
            {
              key: 'status',
              header: 'Status',
              onPhone: true,
              value: (member) => member.status,
              cell: (member) => <StatusTag status={member.status} />,
            },
            {
              key: 'actions',
              header: 'Actions',
              onPhone: true,
              notSortable: true,
              value: () => null,
              cell: (member) => (
                <OverflowMenu flipped size="md" aria-label={`Actions for ${member.name}`} iconDescription={`Actions for ${member.name}`}>
                  <OverflowMenuItem itemText="Cohort history" onClick={() => setDialog({ kind: 'history', member })} />
                  {canChange && member.status === 'ACTIVE' ? (
                    <OverflowMenuItem itemText="Pause" onClick={() => setDialog({ kind: 'pause', member })} />
                  ) : null}
                  {canChange && member.status === 'PAUSED' ? (
                    <OverflowMenuItem
                      itemText="Resume"
                      onClick={() => void run(() => resumeMentee(cohortId, member.menteeId, assignmentId), `${member.name} is back in this cohort.`)}
                    />
                  ) : null}
                  {member.status === 'COMPLETED' ? null : (
                    <OverflowMenuItem isDelete hasDivider itemText="Remove" onClick={() => setDialog({ kind: 'remove', member })} />
                  )}
                </OverflowMenu>
              ),
            },
          ]}
        />
      ) : (
        !error && <SkeletonText paragraph lineCount={5} />
      )}

      {dialog?.kind === 'history' && (
        <MenteeHistory menteeId={dialog.member.menteeId} menteeName={dialog.member.name} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'pause' && (
        <ConfirmDialog
          title={`Pause ${dialog.member.name}?`}
          action="Pause mentee"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await pauseMentee(cohortId, dialog.member.menteeId, assignmentId)
            await finish(`${dialog.member.name} is paused in this cohort.`)
          }}
        >
          <p>For a mentee who is taking a break. They keep their progress, and you can resume them later.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'remove' && (
        <ConfirmDialog
          danger
          title={`Remove ${dialog.member.name}?`}
          action="Remove mentee"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await removeMenteeFromCohort(cohortId, dialog.member.menteeId, assignmentId)
            await finish(`${dialog.member.name} was removed from this cohort.`)
          }}
        >
          <p>They leave this cohort and can join another one. Their account and records are not deleted.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default CohortMentees
