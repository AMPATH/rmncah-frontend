import { useEffect, useState } from 'react'
import { Button, InlineNotification, SkeletonText } from '@carbon/react'
import { Email } from '@carbon/icons-react'

import { useAuth } from '../../../../../../app/auth/hooks/useAuth'
import { messageOf } from '../../../../../../app/admin/hooks/useAsync'
import { resendInvitation } from '../../../../../../app/admin/services/platformApi'

import { getPendingInvitations } from '../../services/pending-invitations.api.ts'
import type { InvitedRole, PendingInvitation } from '../../services/pending-invitations.api.ts'

import { formatDate } from '../shared/labels'

import '../../styles/county-mentor.scss'

interface Props {
  roleCode: InvitedRole
  // Change this number to load the list again, e.g. after someone is added.
  reloadKey: number
  // Tells the page how many there are, for the tab.
  onCount?: (count: number) => void
}

// County Mentor / RH: people they invited who have not accepted yet.
function PendingInvitations({ roleCode, reloadKey, onCount }: Props) {
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.user.id : ''
  const people = roleCode === 'MENTOR' ? 'mentors' : 'mentees'

  const [invitations, setInvitations] = useState<PendingInvitation[] | null>(null)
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
        onCount?.(list.length)
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(messageOf(error))
      })

    return () => {
      cancelled = true
    }
  }, [userId, roleCode, reloadKey, onCount])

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

  if (!invitations) return <SkeletonText paragraph lineCount={3} />

  return (
    <section aria-label="Pending invitations">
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

      {invitations.length === 0 ? (
        <p className="county-page__empty">No pending invitations. Everyone you invited has accepted.</p>
      ) : (
        <>
          <p className="county-page__intro">
            These {people} have not accepted your invitation yet. Links stop working after 24 hours, so send a new one if
            needed.
          </p>
          <ul className="county-page__list">
            {invitations.map((person) => (
              <li key={person.userId} aria-label={`Invitation for ${person.name}`}>
                <div>
                  <strong>{person.name}</strong>
                  <p>
                    {person.email} · Added {formatDate(person.addedAt)}
                  </p>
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
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export default PendingInvitations
