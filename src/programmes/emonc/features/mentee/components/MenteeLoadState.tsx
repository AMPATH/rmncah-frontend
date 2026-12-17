import { Button, InlineLoading, InlineNotification } from '@carbon/react'

import '../styles/mentee-ui.scss'

interface MenteeLoadStateProps {
  loading: boolean
  error: string | null
  onRetry: () => void
  what: string
}

// Shown while a mentee page loads, or when it could not.
function MenteeLoadState({ loading, error, onRetry, what }: MenteeLoadStateProps) {
  if (loading) {
    return (
      <div className="mws-load-state" role="status">
        <InlineLoading description={`Loading your ${what}...`} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mws-load-state">
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title={`Your ${what} could not be loaded.`}
          subtitle={error}
        />
        <Button kind="tertiary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    )
  }

  return null
}

export default MenteeLoadState
