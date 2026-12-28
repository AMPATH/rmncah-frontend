import { useState } from 'react'
import type { ReactNode } from 'react'
import { InlineNotification, Modal, Stack } from '@carbon/react'

import { errorText } from './cohortHelpers'

interface ConfirmDialogProps {
  title: string
  // The text of the button that goes ahead.
  action: string
  danger?: boolean
  children: ReactNode
  // Close the dialog here once it has worked. An error is shown in the dialog.
  onConfirm: () => Promise<unknown>
  onClose: () => void
}

// Asks before doing something.
function ConfirmDialog({ title, action, danger, children, onConfirm, onClose }: ConfirmDialogProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm() {
    setSaving(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(errorText(err))
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      danger={danger}
      modalHeading={title}
      primaryButtonText={saving ? 'Saving...' : action}
      secondaryButtonText="Go back"
      primaryButtonDisabled={saving}
      onRequestClose={onClose}
      onRequestSubmit={() => void handleConfirm()}
    >
      <Stack gap={5}>
        {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
        {children}
      </Stack>
    </Modal>
  )
}

export default ConfirmDialog
