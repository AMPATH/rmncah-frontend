
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@carbon/react'

import {
  downloadMentorLearningResource,
  getMentorLearningResources,
} from '../services/mentor-resource.service'

import type { MentorLearningResource } from '../types/mentor.types'

import ResourceSummary from '../components/resources/ResourceSummary'
import ResourceFilters from '../components/resources/ResourceFilters'
import ResourceList from '../components/resources/ResourceList'
import MentorResourceDetails from '../components/resources/MentorResourceDetails'

import '../styles/mentor-resources.scss'

interface ResourcesPageProps {
  title: string
}

function getErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error && error.message
    ? error.message
    : fallback
}

function isSafeExternalUrl(value: string): boolean {
  try {
    const url = new URL(value)

    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function triggerFileDownload(
  blob: Blob,
  fileName: string,
): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = objectUrl
  link.download = fileName || 'learning-material'

  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 60_000)
}

export default function ResourcesPage({ title }: ResourcesPageProps) {
  const [resources, setResources] = useState<MentorLearningResource[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedModule, setSelectedModule] = useState('All modules')
  const [selectedType, setSelectedType] = useState('All types')

  const [selectedResource, setSelectedResource] =
    useState<MentorLearningResource | null>(null)

  const [downloadingResourceId, setDownloadingResourceId] =
    useState<string | null>(null)

  const [resourceActionError, setResourceActionError] =
    useState<string | null>(null)

  const mountedRef = useRef(false)
  const loadingRequestRef = useRef(false)
  const actionRequestRef = useRef(false)

  const loadResources = useCallback(async () => {
    if (loadingRequestRef.current) {
      return
    }

    loadingRequestRef.current = true
    setLoading(true)
    setError(null)
    setWarnings([])

    try {
      const result = await getMentorLearningResources()

      if (!mountedRef.current) {
        return
      }

      setResources(result.resources)
      setWarnings(result.warnings)
    } catch (err) {
      if (!mountedRef.current) {
        return
      }

      setResources([])
      setWarnings([])
      setError(
        getErrorMessage(
          err,
          'Unable to load learning resources. Please try again.',
        ),
      )
    } finally {
      loadingRequestRef.current = false

      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }, [])

useEffect(() => {
  mountedRef.current = true

  const initialLoad = Promise.resolve().then(() => {
    if (mountedRef.current) {
      void loadResources()
    }
  })

  return () => {
    mountedRef.current = false
    void initialLoad
  }
}, [loadResources])

  const moduleOptions = useMemo(
    () =>
      Array.from(
        new Set(resources.map((resource) => resource.moduleTitle)),
      )
        .filter(Boolean)
        .sort(),
    [resources],
  )

  const filteredResources = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return resources.filter((resource) => {
      const matchesSearch =
        normalizedSearch === '' ||
        resource.title.toLowerCase().includes(normalizedSearch) ||
        resource.description.toLowerCase().includes(normalizedSearch) ||
        resource.moduleTitle.toLowerCase().includes(normalizedSearch) ||
        resource.fileName.toLowerCase().includes(normalizedSearch)

      const matchesModule =
        selectedModule === 'All modules' ||
        resource.moduleTitle === selectedModule

      const matchesType =
        selectedType === 'All types' ||
        resource.type === selectedType

      return matchesSearch && matchesModule && matchesType
    })
  }, [resources, searchTerm, selectedModule, selectedType])

  function clearFilters() {
    setSearchTerm('')
    setSelectedModule('All modules')
    setSelectedType('All types')
  }

  function closeResourceDetails() {
    if (actionRequestRef.current) {
      return
    }

    setSelectedResource(null)
    setResourceActionError(null)
  }

  function openExternalVideo(resource: MentorLearningResource) {
    if (!isSafeExternalUrl(resource.externalUrl)) {
      setResourceActionError(
        'This video does not have a valid external viewing link.',
      )
      return
    }

    const openedWindow = window.open(
      resource.externalUrl,
      '_blank',
      'noopener,noreferrer',
    )

    if (!openedWindow) {
      setResourceActionError(
        'The video could not be opened. Please allow pop-ups and try again.',
      )
    }
  }

  async function retrieveFile(
    resource: MentorLearningResource,
    mode: 'open' | 'download',
  ) {
    if (actionRequestRef.current) {
      return
    }

    if (!resource.canDownload) {
      setResourceActionError(
        'This learning material does not have an available file.',
      )
      return
    }

    actionRequestRef.current = true
    setDownloadingResourceId(resource.id)
    setResourceActionError(null)

    let popup: Window | null = null

    if (mode === 'open') {
      popup = window.open('', '_blank')

      if (popup) {
        popup.opener = null
      }
    }

    try {
      const blob = await downloadMentorLearningResource(resource.id)

      if (!mountedRef.current) {
        popup?.close()
        return
      }

      if (mode === 'download' || !popup) {
        triggerFileDownload(
          blob,
          resource.fileName || 'learning-material',
        )

        if (mode === 'open' && !popup) {
          setResourceActionError(
            'A new tab could not be opened. The file has been downloaded instead.',
          )
        }
      } else {
        const objectUrl = URL.createObjectURL(blob)

        popup.location.href = objectUrl

        window.setTimeout(() => {
          URL.revokeObjectURL(objectUrl)
        }, 60_000)
      }
    } catch (err) {
      popup?.close()

      if (mountedRef.current) {
        setResourceActionError(
          getErrorMessage(
            err,
            mode === 'open'
              ? 'Unable to open this learning material.'
              : 'Unable to download this learning material.',
          ),
        )
      }
    } finally {
      actionRequestRef.current = false

      if (mountedRef.current) {
        setDownloadingResourceId(null)
      }
    }
  }

  async function openLearningResource(
    resource: MentorLearningResource,
  ) {
    if (resource.type === 'Video') {
      openExternalVideo(resource)
      return
    }

    await retrieveFile(resource, 'open')
  }

  async function downloadLearningResource(
    resource: MentorLearningResource,
  ) {
    await retrieveFile(resource, 'download')
  }

  return (
    <section className="mentor-resources">
      <div className="mentor-resources__header">
        <div>
          <span className="mentor-resources__eyebrow">
            MENTOR WORKSPACE
          </span>

          <h1>{title}</h1>

          <p>
            Access learning materials assigned to your training modules
            to support your training sessions and mentee development.
          </p>
        </div>
      </div>

      {error && (
        <div className="mentor-resources__feedback" role="alert">
          <p>{error}</p>

          <Button
            kind="tertiary"
            size="sm"
            disabled={loading}
            onClick={() => void loadResources()}
          >
            {loading ? 'Retrying...' : 'Retry'}
          </Button>
        </div>
      )}

      {!loading && !error && (
        <>
          {warnings.length > 0 && (
            <div className="mentor-resources__feedback" role="status">
              <p>
                Some learning materials could not be loaded. The
                available results are shown below.
              </p>

              <ul>
                {warnings.map((warning, index) => (
                  <li key={`${warning}-${index}`}>{warning}</li>
                ))}
              </ul>

              <Button
                kind="tertiary"
                size="sm"
                disabled={loading}
                onClick={() => void loadResources()}
              >
                Retry
              </Button>
            </div>
          )}

          <ResourceSummary
            resources={resources}
            isIncomplete={warnings.length > 0}
          />

          <section className="resource-directory">
            <div className="resource-directory__header">
              <div>
                <h2>Learning resource library</h2>
                <p>
                  Browse active learning materials assigned to your
                  training modules.
                </p>
              </div>

              <span className="resource-directory__count">
                {filteredResources.length}{' '}
                {filteredResources.length === 1 ? 'resource' : 'resources'}
              </span>
            </div>

            <ResourceFilters
              searchTerm={searchTerm}
              selectedModule={selectedModule}
              selectedType={selectedType}
              moduleOptions={moduleOptions}
              onSearchChange={setSearchTerm}
              onModuleChange={setSelectedModule}
              onTypeChange={setSelectedType}
              onClear={clearFilters}
            />

            <ResourceList
              resources={filteredResources}
              hasResources={resources.length > 0}
              isIncomplete={warnings.length > 0}
              onView={(resource) => {
                setResourceActionError(null)
                setSelectedResource(resource)
              }}
            />
          </section>
        </>
      )}

      {loading && (
        <div className="resource-empty" aria-live="polite">
          <p>Loading learning materials...</p>
        </div>
      )}

      {selectedResource && (
        <div className="resource-details-overlay">
          <button
            type="button"
            className="resource-details-overlay__backdrop"
            aria-label="Close resource details"
            onClick={closeResourceDetails}
          />

          <MentorResourceDetails
            resource={selectedResource}
            onClose={closeResourceDetails}
            onOpen={() => void openLearningResource(selectedResource)}
            onDownload={() => void downloadLearningResource(selectedResource)}
            downloading={downloadingResourceId === selectedResource.id}
            actionError={resourceActionError}
          />
        </div>
      )}
    </section>
  )
}
