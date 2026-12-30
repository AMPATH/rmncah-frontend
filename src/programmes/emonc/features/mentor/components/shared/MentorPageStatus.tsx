import { InlineNotification } from '@carbon/react'

import { PageStatus } from '../../../county-mentor/components/shared/PageParts'

interface MentorPageStatusProps {
  assignmentId: string | null
  error: string
  hasData: boolean
  warnings?: string[]
}

function MentorPageStatus({ assignmentId, error, hasData, warnings = [] }: MentorPageStatusProps) {
  if (!assignmentId) {
    return (
      <InlineNotification
        kind="warning"
        lowContrast
        hideCloseButton
        title="No facility assigned"
        subtitle="Your account has no active Mentor role at a facility. Ask your County Mentor to add it."
      />
    )
  }
  return (
    <>
      <PageStatus error={error} hasData={hasData} />
      {warnings.length > 0 && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title="Some information could not be loaded"
          subtitle={warnings.join(' ')}
        />
      )}
    </>
  )
}

export default MentorPageStatus
