import { useState } from 'react'
import { Button, InlineNotification, Tag } from '@carbon/react'
import { Download, Launch } from '@carbon/icons-react'

import { saveFile } from '../../mentee/services/mentee.service.ts'
import { RecordLink } from '../../county-mentor/components/shared/DetailParts'
import { PageHeader, StatTiles } from '../../county-mentor/components/shared/PageParts'
import RecordTable from '../../county-mentor/components/shared/RecordTable'
import MentorPageStatus from '../components/shared/MentorPageStatus'
import { useMentorData } from '../hooks/useMentorData'
import { downloadMentorLearningResource, getMentorLearningResources } from '../services/mentor-resource.service'
import type { MentorLearningResource, MentorLearningResourceType } from '../types/mentor.types'

const TYPE_TAGS: Record<MentorLearningResourceType, 'blue' | 'purple' | 'teal' | 'cyan'> = {
  'Module section': 'blue',
  'E-book': 'cyan',
  Slides: 'purple',
  Video: 'teal',
}

const isWebLink = (value: string) => /^https?:\/\//i.test(value)

// A browser can show a PDF. Slides and Word files are downloaded instead.
const isPdf = (resource: MentorLearningResource) => resource.fileName.toLowerCase().endsWith('.pdf')

// The learning materials of the modules given to the Mentor's cohorts.
function ResourcesPage({ title }: { title: string }) {
  const { assignmentId, data, error, loading, reload } = useMentorData(getMentorLearningResources)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [fileError, setFileError] = useState('')

  const resources = data?.resources ?? []
  const count = (type: MentorLearningResourceType) => resources.filter((resource) => resource.type === type).length

  async function getFile(resource: MentorLearningResource, action: 'open' | 'download') {
    if (!resource.downloadPath || busyId) return
    setBusyId(resource.id)
    setFileError('')
    // The tab has to open on the click itself, or the browser blocks it.
    const tab = action === 'open' ? window.open('', '_blank') : null
    try {
      const file = await downloadMentorLearningResource(resource.downloadPath)
      if (tab) {
        const address = URL.createObjectURL(file)
        tab.location.href = address
        window.setTimeout(() => URL.revokeObjectURL(address), 60_000)
      } else {
        saveFile(file, resource.fileName)
      }
    } catch (err) {
      tab?.close()
      setFileError(err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  function renderActions(resource: MentorLearningResource) {
    if (resource.type === 'Video') {
      return isWebLink(resource.externalUrl) ? (
        <Button
          kind="ghost"
          size="sm"
          renderIcon={Launch}
          href={resource.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Watch ${resource.title}`}
        >
          Watch
        </Button>
      ) : (
        <span className="county-page__muted">No link added</span>
      )
    }
    if (!resource.downloadPath) {
      return <span className="county-page__muted">{resource.needsActiveCohort ? 'Needs an active cohort' : 'No file added'}</span>
    }
    return (
      <Button
        kind="ghost"
        size="sm"
        renderIcon={Download}
        disabled={busyId !== null}
        aria-label={`Download ${resource.title}`}
        onClick={() => void getFile(resource, 'download')}
      >
        {busyId === resource.id ? 'Loading...' : 'Download'}
      </Button>
    )
  }

  return (
    <div className="county-page">
      <PageHeader
        title={title}
        description="Reading, slides and videos of your cohorts' modules. Click the name of a PDF to read it."
        loading={loading}
        onRefresh={reload}
      />
      <MentorPageStatus assignmentId={assignmentId} error={error} hasData={data !== null} warnings={data?.warnings} />
      {fileError && (
        <InlineNotification
          kind="error"
          lowContrast
          title="The file could not be opened"
          subtitle={fileError}
          onCloseButtonClick={() => setFileError('')}
        />
      )}
      {data && (
        <>
          <StatTiles
            label="Resource totals"
            stats={[
              { label: 'Module sections', value: count('Module section'), detail: 'What your mentees read' },
              { label: 'E-books', value: count('E-book'), detail: 'Extra reading' },
              { label: 'Slides', value: count('Slides'), detail: 'For your sessions' },
              { label: 'Videos', value: count('Video'), detail: 'To watch online' },
            ]}
          />
          <RecordTable
            title="Resources"
            rows={resources}
            rowId={(resource) => resource.id}
            searchText={(resource) => `${resource.title} ${resource.description} ${resource.moduleTitle} ${resource.fileName}`}
            filters={[
              { key: 'module', all: 'All modules', value: (resource) => resource.moduleTitle },
              { key: 'type', all: 'All types', value: (resource) => resource.type },
            ]}
            empty="No resources yet. They show here after you give a module to a cohort."
            columns={[
              {
                key: 'title',
                header: 'Resource',
                value: (resource) => resource.title,
                cell: (resource) => (
                  <div className="county-table__name">
                    {resource.downloadPath && isPdf(resource) ? (
                      <RecordLink onClick={() => void getFile(resource, 'open')}>{resource.title}</RecordLink>
                    ) : (
                      resource.title
                    )}
                    {resource.description && <span>{resource.description}</span>}
                  </div>
                ),
              },
              { key: 'module', header: 'Module', value: (resource) => resource.moduleTitle },
              {
                key: 'type',
                header: 'Type',
                value: (resource) => resource.type,
                cell: (resource) => <Tag size="sm" type={TYPE_TAGS[resource.type]}>{resource.type}</Tag>,
              },
              { key: 'size', header: 'Size', value: (resource) => resource.fileSize || null, cell: (resource) => resource.fileSize || '–', notSortable: true },
              { key: 'actions', header: 'File', onPhone: true, notSortable: true, value: () => null, cell: renderActions },
            ]}
          />
        </>
      )}
    </div>
  )
}

export default ResourcesPage
