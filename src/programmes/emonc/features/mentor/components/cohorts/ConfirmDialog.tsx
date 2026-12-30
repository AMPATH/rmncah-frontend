import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button, InlineNotification, Modal, Stack } from '@carbon/react'
import { Help, WarningAlt } from '@carbon/icons-react'
import type { CarbonIconType } from '@carbon/icons-react'

import { errorText } from './cohortHelpers'
import '../../styles/confirm-dialog.scss'

interface ConfirmDialogProps {
  title: string
  action: string
  danger?: boolean
  icon?: CarbonIconType
  backText?: string
  children: ReactNode
  onConfirm: () => Promise<unknown>
  onClose: () => void
}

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
