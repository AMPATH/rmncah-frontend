import { useState } from 'react'
import type { ReactNode } from 'react'
import { InlineNotification } from '@carbon/react'

import type { useCountyDirectory } from '../../hooks/useCountyDirectory'
import type { CountyDirectory } from '../../services/county-directory.api'
import { PageHeader, PageStatus } from '../shared/PageParts'
import RecordDetails from './RecordDetails'
import type { OpenRecord } from './RecordLists'

interface DirectoryPageProps {
  title: string
  description: string
  county: ReturnType<typeof useCountyDirectory>
  action?: ReactNode
  children: (directory: CountyDirectory, onOpen: (record: OpenRecord) => void) => ReactNode
}

// The Mentors, Mentees and Cohorts pages: a list, and the record opened from it.
function DirectoryPage({ title, description, county, action, children }: DirectoryPageProps) {
  const { assignmentId, directory, error, loading, reload } = county
  const [trail, setTrail] = useState<OpenRecord[]>([])
  const [notice, setNotice] = useState('')

  return (
    <div className="county-page">
      {/* The list stays in the page while a record is open, so its search and filters are kept. */}
      <div hidden={trail.length > 0}>
        <PageHeader title={title} description={description} loading={loading} onRefresh={reload} action={action} />
        {notice && (
          <InlineNotification kind="success" role="status" lowContrast title={notice} onCloseButtonClick={() => setNotice('')} />
        )}
        <PageStatus assignmentId={assignmentId} error={error} hasData={directory !== null} />
        {directory && children(directory, (record) => setTrail([record]))}
      </div>

      {directory && trail.length > 0 && (
        <RecordDetails
          rootTitle={title}
          directory={directory}
          assignmentId={assignmentId}
          trail={trail}
          onTrailChange={setTrail}
          onDeactivated={(name) => {
            setNotice(`${name}'s account is deactivated.`)
            setTrail([])
            reload()
          }}
        />
      )}
    </div>
  )
}

export default DirectoryPage
