import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button, InlineNotification, Modal, Stack } from '@carbon/react'
import { Help, WarningAlt } from '@carbon/icons-react'
import type { CarbonIconType } from '@carbon/icons-react'

import { errorText } from './cohortHelpers'
import '../../styles/confirm-dialog.scss'

interface ConfirmDialogProps {
  title: string
  // The text of the button that goes ahead.
  action: string
  danger?: boolean
  icon?: CarbonIconType
  // The text of the button that closes the dialog without doing anything.
  backText?: string
  children: ReactNode
  // Close the dialog here once it has worked. An error is shown in the dialog.
  onConfirm: () => Promise<unknown>
  onClose: () => void
}

// Asks before doing something. It looks like the sign-out question in the top bar.
function ConfirmDialog({ title, action, danger, icon, backText = 'Go back', children, onConfirm, onClose }: ConfirmDialogProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const Icon = icon ?? (danger ? WarningAlt : Help)

  async function handleConfirm() {
    setSaving(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      passiveModal
      size="xs"
      className={`emonc-confirm${danger ? ' emonc-confirm--danger' : ''}`}
      aria-label={title}
      // Start at the first field, or at "Go back" when there is none.
      selectorPrimaryFocus="select, textarea, [data-modal-primary-focus]"
      modalHeading={
        <>
          <span className="emonc-confirm__icon" aria-hidden="true">
            <Icon size={24} />
          </span>
          {title}
        </>
      }
      onRequestClose={() => {
        if (!saving) onClose()
      }}
    >
      <Stack gap={5}>
        {error && <InlineNotification kind="error" lowContrast hideCloseButton title="Not saved" subtitle={error} />}
        {children}
      </Stack>
      <div className="emonc-confirm__actions">
        <Button kind="tertiary" size="md" data-modal-primary-focus disabled={saving} onClick={onClose}>
          {backText}
        </Button>
        <Button kind={danger ? 'danger' : 'primary'} size="md" disabled={saving} onClick={() => void handleConfirm()}>
          {saving ? 'Please wait...' : action}
        </Button>
      </div>
    </Modal>
  )
}

export default ConfirmDialog
