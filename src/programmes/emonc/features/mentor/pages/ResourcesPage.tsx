import { useMemo, useState } from 'react'
import { Button } from '@carbon/react'

import { useCurriculum } from '../../../data/providers/CurriculumContext'

import ResourceSummary from '../components/resources/ResourceSummary'
import ResourceFilters from '../components/resources/ResourceFilters'
import ResourceList from '../components/resources/ResourceList'
import MentorResourceDetails from '../components/resources/MentorResourceDetails'

import type { MentorLearningResource } from '../types/mentor.types'

import '../styles/mentor-resources.scss'

interface ResourcesPageProps {
  title: string
}

export default function ResourcesPage({ title }: ResourcesPageProps) {
  const {
    modules,
    sections,
    materials,
    loading,
    error,
    refresh,
  } = useCurriculum()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedModule, setSelectedModule] = useState('All modules')
  const [selectedType, setSelectedType] = useState('All types')
  const [selectedResource, setSelectedResource] =
    useState<MentorLearningResource | null>(null)

  const publishedResources = useMemo(() => {
    const publishedModules = modules.filter(
      (module) => module.status === 'Published',
    )
    const publishedModuleIds = new Set(
      publishedModules.map((module) => module.id),
    )
    const moduleById = new Map(
      publishedModules.map((module) => [module.id, module]),
    )
    const sectionById = new Map(
      sections.map((section) => [section.id, section]),
    )

    return materials
      .filter((material) => publishedModuleIds.has(material.moduleId))
      .map((material): MentorLearningResource => {
        const module = moduleById.get(material.moduleId)
        const section = sectionById.get(material.sectionId)

        return {
          id: material.id,
          title: material.title,
          description: material.description,
          type: material.type,
          moduleTitle: module?.title ?? '',
          sectionTitle: section?.title,
          fileName: material.fileName,
          fileSize: material.fileSize,
          resourceUrl: material.resourceUrl,
        }
      })
  }, [modules, sections, materials])

  const moduleOptions = useMemo(
    () =>
      Array.from(
        new Set(publishedResources.map((resource) => resource.moduleTitle)),
      )
        .filter(Boolean)
        .sort(),
    [publishedResources],
  )

  const filteredResources = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return publishedResources.filter((resource) => {
      const matchesSearch =
        normalizedSearch === '' ||
        resource.title.toLowerCase().includes(normalizedSearch) ||
        resource.description.toLowerCase().includes(normalizedSearch) ||
        resource.moduleTitle.toLowerCase().includes(normalizedSearch) ||
        (resource.sectionTitle ?? '').toLowerCase().includes(normalizedSearch)

      const matchesModule =
        selectedModule === 'All modules' ||
        resource.moduleTitle === selectedModule

      const matchesType =
        selectedType === 'All types' ||
        resource.type === selectedType

      return matchesSearch && matchesModule && matchesType
    })
  }, [publishedResources, searchTerm, selectedModule, selectedType])

  function clearFilters() {
    setSearchTerm('')
    setSelectedModule('All modules')
    setSelectedType('All types')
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
            Access published learning materials to support your
            training sessions and mentee development.
          </p>
        </div>

      </div>

      {error && (
        <div className="mentor-resources__feedback" role="alert">
          <p>{error}</p>
          <Button
            kind="tertiary"
            size="sm"
            onClick={() => void refresh()}
          >
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && (
        <>
          <ResourceSummary resources={publishedResources} />

          <section className="resource-directory">
            <div className="resource-directory__header">
              <div>
                <h2>Learning resource library</h2>
                <p>
                  Browse learning materials published for your training
                  modules.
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
              onView={setSelectedResource}
            />
          </section>
        </>
      )}

      {loading && (
        <div className="resource-empty" aria-live="polite">
          <p>Loading published curriculum materials...</p>
        </div>
      )}

      {selectedResource && (
        <div className="resource-details-overlay">
          <button
            type="button"
            className="resource-details-overlay__backdrop"
            aria-label="Close resource details"
            onClick={() => setSelectedResource(null)}
          />

          <MentorResourceDetails
            resource={selectedResource}
            onClose={() => setSelectedResource(null)}
          />
        </div>
      )}
    </section>
  )
}
