import { useEffect, useState } from 'react'
import { Button, InlineNotification, Stack } from '@carbon/react'
import { Email } from '@carbon/icons-react'

import { useAuth } from '../../../../../../app/auth/hooks/useAuth'
import { messageOf } from '../../../../../../app/admin/hooks/useAsync'
import { resendInvitation } from '../../../../../../app/admin/services/platformApi'

import { getPendingInvitations } from '../../services/pending-invitations.api.ts'
import type { InvitedRole, PendingInvitation } from '../../services/pending-invitations.api.ts'

import '../../../../styles/workflow.scss'

interface Props {
  roleCode: InvitedRole
  // Change this number to load the list again, e.g. after someone is added.
  reloadKey: number
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'date not recorded'
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

// County Mentor / RH: people they invited who have not accepted yet. Hidden when there are none.
function PendingInvitations({ roleCode, reloadKey }: Props) {
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.user.id : ''
  const people = roleCode === 'MENTOR' ? 'mentors' : 'mentees'

  const [invitations, setInvitations] = useState<PendingInvitation[]>([])
  const [loadError, setLoadError] = useState('')
  const [sendingId, setSendingId] = useState('')
  const [result, setResult] = useState<{ kind: 'success' | 'error'; title: string; text: string } | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    getPendingInvitations(userId, roleCode)
      .then((list) => {
        if (cancelled) return
        setInvitations(list)
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(messageOf(error))
      })

    return () => {
      cancelled = true
    }
  }, [userId, roleCode, reloadKey])

  async function handleResend(person: PendingInvitation) {
    setSendingId(person.userId)
    setResult(null)
    try {
      await resendInvitation(person.userId)
      setResult({
        kind: 'success',
        title: `A new invitation was sent to ${person.email}.`,
        text: 'The link works for 24 hours. Older links no longer work.',
      })
    } catch (error) {
      setResult({ kind: 'error', title: `The invitation to ${person.name} was not sent.`, text: messageOf(error) })
    } finally {
      setSendingId('')
    }
  }

  if (loadError) {
    return (
      <InlineNotification
        kind="warning"
        lowContrast
        hideCloseButton
        title="Pending invitations could not be loaded"
        subtitle={loadError}
      />
    )
  }

  if (invitations.length === 0) return null

  return (
    <section className="wf-block" aria-labelledby="pending-invitations-heading">
      <div className="wf-heading">
        <div>
          <h3 id="pending-invitations-heading">Pending invitations</h3>
          <p>
            These {people} have not accepted your invitation yet. Links stop working after 24 hours, so send a new one
            if needed.
          </p>
        </div>
        <span className="wf-count">{invitations.length}</span>
      </div>

      <Stack gap={4}>
        {result && (
          <InlineNotification
            kind={result.kind}
            role={result.kind === 'error' ? 'alert' : 'status'}
            lowContrast
            title={result.title}
            subtitle={result.text}
            onCloseButtonClick={() => setResult(null)}
          />
        )}

        <ul className="wf-list">
          {invitations.map((person) => (
            <li key={person.userId} className="wf-item" aria-label={`Invitation for ${person.name}`}>
              <div className="wf-item-head">
                <div>
                  <strong>{person.name}</strong>
                  <span className="wf-meta">
                    {person.email} · Added {formatDate(person.addedAt)}
                  </span>
                </div>
                <Button
                  kind="tertiary"
                  size="sm"
                  renderIcon={Email}
                  disabled={sendingId !== ''}
                  onClick={() => void handleResend(person)}
                >
                  {sendingId === person.userId ? 'Sending...' : 'Resend invitation'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Stack>
    </section>
  )
}

export default PendingInvitations
