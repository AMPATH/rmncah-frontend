import { useState } from 'react'
import { Button, InlineNotification, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react'

import { changeCohortStatus } from '../../services/mentor-cohort-manage.service.ts'
import type { CohortStatusChange } from '../../services/mentor-cohort-manage.service.ts'
import { updateCohort } from '../../services/mentor-cohort.service'
import type { MyCohort } from '../../services/mentor-cohort.service'
import { DetailHeader, Facts, Trail } from '../../../county-mentor/components/shared/DetailParts'
import { StatusTag } from '../../../county-mentor/components/shared/PageParts'
import { formatDate } from '../../../county-mentor/components/shared/labels'
import CohortForm from './CohortForm'
import CohortMentees from './CohortMentees'
import CohortModules from './CohortModules'
import CohortSubmission from './CohortSubmission'
import ConfirmDialog from './ConfirmDialog'
import { hasPassedEnd, isOpen } from './cohortHelpers'

interface CohortDetailsProps {
  cohort: MyCohort
  assignmentId: string
  rootTitle: string
  // Shown when the cohort opens, e.g. after it was created.
  notice: string
  onBack: () => void
  onChanged: () => void
}

const STATUS_CHANGES: Record<CohortStatusChange, { action: string; body: string; done: string }> = {
  ACTIVE: {
    action: 'Activate cohort',
    body: 'Its mentees are told by email that they are in the cohort, and they can start its modules. A cohort cannot go back to draft.',
    done: 'The cohort is active.',
  },
  COMPLETED: {
    action: 'Mark as completed',
    body: 'The cohort is closed as finished and cannot be reopened. Its mentees cannot join another cohort until you remove them from this one.',
    done: 'The cohort is completed.',
  },
  CANCELLED: {
    action: 'Cancel cohort',
    body: 'The cohort stops and cannot be reopened. Its mentees cannot join another cohort until you remove them from this one.',
    done: 'The cohort is cancelled.',
  },
}

function CohortDetails({ cohort, assignmentId, rootTitle, notice, onBack, onChanged }: CohortDetailsProps) {
  const [message, setMessage] = useState(notice)
  const [editing, setEditing] = useState(false)
  const [changingTo, setChangingTo] = useState<CohortStatusChange | null>(null)

  const cohortId = String(cohort.id)
  const status = cohort.status.toUpperCase()
  const canChange = isOpen(status)
  const nextStatus = status === 'DRAFT' ? 'ACTIVE' : 'COMPLETED'

  function finish(done: string) {
    setEditing(false)
    setChangingTo(null)
    setMessage(done)
    onChanged()
  }

  return (
    <div>
      <Trail steps={[{ label: rootTitle, onClick: onBack }, { label: cohort.name, onClick: () => {} }]} />
      <DetailHeader
        title={cohort.name}
        subtitle={cohort.description ?? undefined}
        tag={<StatusTag status={status} />}
        action={
          canChange && (
            <div className="county-page__header-actions">
              <Button size="md" kind="danger--ghost" onClick={() => setChangingTo('CANCELLED')}>Cancel cohort</Button>
              <Button size="md" kind="tertiary" onClick={() => setEditing(true)}>Edit details</Button>
              <Button size="md" onClick={() => setChangingTo(nextStatus)}>{STATUS_CHANGES[nextStatus].action}</Button>
            </div>
          )
        }
      />

      {message && <InlineNotification kind="success" role="status" lowContrast title={message} onCloseButtonClick={() => setMessage('')} />}
      {status === 'DRAFT' && (
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title="This cohort is a draft."
          subtitle="Add its mentees and modules, then activate it."
        />
      )}
      {hasPassedEnd(cohort) && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="The end date has passed."
          subtitle="Mark the cohort as completed, or edit the end date."
        />
      )}

      <Facts
        facts={[
          ['Facility', cohort.facility],
          ['Active mentees', String(cohort.menteesCount ?? 0)],
          ['Average progress', cohort.progress === null ? '' : `${cohort.progress}%`],
          ['Start date', formatDate(cohort.startDate)],
          ['Expected end date', formatDate(cohort.endDate)],
        ]}
      />

      {status === 'COMPLETED' && <CohortSubmission cohort={cohort} assignmentId={assignmentId} />}

      <Tabs>
        <TabList aria-label="Parts of the cohort">
          <Tab>Mentees</Tab>
          <Tab>Modules and sessions</Tab>
        </TabList>
        <TabPanels>
          <TabPanel>
            <CohortMentees
              cohortId={cohortId}
              assignmentId={assignmentId}
              canChange={canChange}
              progressByMentee={cohort.progressByMentee}
              onChanged={onChanged}
            />
          </TabPanel>
          <TabPanel>
            <CohortModules cohortId={cohortId} assignmentId={assignmentId} canChange={canChange} onChanged={onChanged} />
          </TabPanel>
        </TabPanels>
      </Tabs>

      {editing && (
        <CohortForm
          cohort={cohort}
          facility={cohort.facility}
          onClose={() => setEditing(false)}
          onSave={async (values) => {
            await updateCohort(cohortId, values, assignmentId)
            finish('The cohort was updated.')
          }}
        />
      )}
      {changingTo && (
        <ConfirmDialog
          danger={changingTo === 'CANCELLED'}
          title={`${STATUS_CHANGES[changingTo].action}?`}
          action={STATUS_CHANGES[changingTo].action}
          onClose={() => setChangingTo(null)}
          onConfirm={async () => {
            await changeCohortStatus(cohortId, changingTo, assignmentId)
            finish(STATUS_CHANGES[changingTo].done)
          }}
        >
          <p>{STATUS_CHANGES[changingTo].body}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}

export default CohortDetails
