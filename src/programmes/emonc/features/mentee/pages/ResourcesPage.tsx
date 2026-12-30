import { useMemo, useState } from 'react'
import { Button, InlineNotification, Search, Select, SelectItem } from '@carbon/react'
import { Document, FolderOpen, Locked, Play, PresentationFile } from '@carbon/icons-react'

import MaterialViewer from '../components/MaterialViewer'
import { canViewInPage } from '../components/materialViewer.helpers.ts'
import MenteeLoadState from '../components/MenteeLoadState'
import { Empty, Kpi, PageHeader, Panel } from '../components/ui/MenteeUi'
import { materialIcon } from '../components/ui/menteeFormat'

import { useMenteeData } from '../hooks/useMenteeData'
import {
  completeSectionContent,
  downloadMaterialFile,
  downloadSectionPdf,
  getMenteeResources,
  saveFile,
  type MenteeResource,
} from '../services/mentee.service.ts'
import { openFile } from '../services/openFile.ts'
import { slidesProgressKey } from '../services/slideProgress.ts'

interface ResourcesPageProps {
  title: string
}

const ALL_MODULES = 'All modules'
const ALL_TYPES = 'All types'

export default function ResourcesPage({ title }: ResourcesPageProps) {
  const { data: resources, loading, error, reload } = useMenteeData(getMenteeResources)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedModule, setSelectedModule] = useState(ALL_MODULES)
  const [selectedType, setSelectedType] = useState(ALL_TYPES)
  const [busyId, setBusyId] = useState<string | null>(null)
  // A section's own PDF comes with the section it belongs to.
  const [viewing, setViewing] = useState<{ resource: MenteeResource; pdf?: Blob } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const all = useMemo(() => resources ?? [], [resources])

  const moduleOptions = useMemo(
    () => Array.from(new Set(all.map((resource) => resource.moduleTitle))).sort(),
    [all],
  )

  const filteredResources = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return all.filter((resource) => {
      const matchesSearch =
        normalizedSearch === '' ||
        resource.title.toLowerCase().includes(normalizedSearch) ||
        resource.description.toLowerCase().includes(normalizedSearch) ||
        resource.moduleTitle.toLowerCase().includes(normalizedSearch)
      const matchesModule = selectedModule === ALL_MODULES || resource.moduleTitle === selectedModule
      const matchesType = selectedType === ALL_TYPES || resource.type === selectedType
      return matchesSearch && matchesModule && matchesType
    })
  }, [all, searchTerm, selectedModule, selectedType])

  function handleClearFilters() {
    setSearchTerm('')
    setSelectedModule(ALL_MODULES)
    setSelectedType(ALL_TYPES)
  }

  const hasFilters = searchTerm !== '' || selectedModule !== ALL_MODULES || selectedType !== ALL_TYPES

  async function handleFile(resource: MenteeResource, mode: 'open' | 'download') {
    if (busyId) return
    setActionError(null)
    if (resource.section) {
      await handleSectionFile(resource, resource.section, mode)
      return
    }
    if (mode === 'open' && canViewInPage(resource)) {
      setViewing({ resource })
      return
    }
    if (mode === 'open' && !resource.hasFile && resource.externalUrl) {
      window.open(resource.externalUrl, '_blank', 'noopener,noreferrer')
      return
    }
    setBusyId(resource.id)
    try {
      if (mode === 'open') {
        await openFile(() => downloadMaterialFile(resource.id), resource.fileName)
      } else {
        saveFile(await downloadMaterialFile(resource.id), resource.fileName)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'This resource could not be opened.')
    } finally {
      setBusyId(null)
    }
  }

  // Downloading a section does not mark it read; opening every slide does.
  async function handleSectionFile(
    resource: MenteeResource,
    section: NonNullable<MenteeResource['section']>,
    mode: 'open' | 'download',
  ) {
    if (!section.progressId) return
    setBusyId(resource.id)
    try {
      const pdf = await downloadSectionPdf(section.id, section.progressId)
      if (!pdf) setActionError(`There are no slides for ${resource.title} yet.`)
      else if (mode === 'download') saveFile(pdf, resource.fileName)
      else setViewing({ resource, pdf })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `This section could not be ${mode === 'open' ? 'opened' : 'downloaded'}.`)
    } finally {
      setBusyId(null)
    }
  }

  // Reading a section here counts the same as reading it in My cohort.
  async function handleSectionRead(resource: MenteeResource, progressId: string, sectionId: string) {
    setBusyId(resource.id)
    setActionError(null)
    try {
      await completeSectionContent(progressId, sectionId)
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'This section could not be marked as read.')
    } finally {
      setBusyId(null)
    }
  }

  const header = (
    <PageHeader title={title} subtitle="All the learning materials in your modules: section slides, e-books and videos." />
  )

  if (!resources) {
    return (
      <div className="mws-page">
        {header}
        <MenteeLoadState loading={loading} error={error} onRetry={() => void reload()} what="resources" />
      </div>
    )
  }

  const viewingPdf = viewing?.pdf
  const viewingSection = viewing?.resource.section
  const count = (type: MenteeResource['type']) => all.filter((item) => item.type === type).length

  return (
    <div className="mws-page">
      {header}

      <section className="mws-kpis" aria-label="Resource summary">
        <Kpi icon={<FolderOpen size={16} />} label="Materials" value={all.length} sub="Materials for your modules" />
        <Kpi icon={<Document size={16} />} label="E-books" value={count('E-book')} sub="Digital learning guides" />
        <Kpi icon={<PresentationFile size={16} />} label="Slides" value={count('Slides')} sub="Teaching presentations" />
        <Kpi icon={<Play size={16} />} label="Videos" value={count('Video')} sub="Practical learning videos" />
      </section>

      {actionError && (
        <InlineNotification
          className="mws-notice"
          kind="error"
          lowContrast
          title="That did not work."
          subtitle={actionError}
          onCloseButtonClick={() => setActionError(null)}
        />
      )}

      <Panel
        id="mentee-resources"
        title="Your learning materials"
        count={`${filteredResources.length} ${filteredResources.length === 1 ? 'material' : 'materials'}`}
        action={
          <Button kind="ghost" size="sm" disabled={!hasFilters} onClick={handleClearFilters}>
            Clear filters
          </Button>
        }
      >
        <div className="mws-toolbar">
          <Search
            size="md"
            labelText="Search learning materials"
            placeholder="Search by title, module or keyword"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          <Select
            id="mentee-resource-module"
            labelText="Module"
            size="md"
            value={selectedModule}
            onChange={(event) => setSelectedModule(event.target.value)}
          >
            <SelectItem value={ALL_MODULES} text={ALL_MODULES} />
            {moduleOptions.map((module) => (
              <SelectItem key={module} value={module} text={module} />
            ))}
          </Select>
          <Select
            id="mentee-resource-type"
            labelText="Resource type"
            size="md"
            value={selectedType}
            onChange={(event) => setSelectedType(event.target.value)}
          >
            <SelectItem value={ALL_TYPES} text={ALL_TYPES} />
            <SelectItem value="E-book" text="E-book" />
            <SelectItem value="Slides" text="Slides" />
            <SelectItem value="Video" text="Video" />
          </Select>
        </div>

        {filteredResources.length === 0 ? (
          <Empty title={all.length === 0 ? 'No learning materials yet' : 'No resources found'}>
            <p>
              {all.length === 0
                ? 'Materials appear here once your cohort is given a module that has some.'
                : 'No learning materials match your search or filters.'}
            </p>
          </Empty>
        ) : (
          <div className="mws-table-wrap">
            <table className="mws-table">
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Module</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="mws-table__end">
                    <span className="cds--visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredResources.map((resource) => {
                  const section = resource.section
                  const canOpen = section ? Boolean(section.progressId) : resource.hasFile || Boolean(resource.externalUrl)
                  const busy = busyId === resource.id
                  return (
                    <tr key={resource.id}>
                      <td>
                        <div className="mws-row-title">
                          <span className="mws-row-title__icon mws-row-title__icon--plain" aria-hidden="true">
                            {materialIcon[resource.type]}
                          </span>
                          <div>
                            <span className="mws-row-title__name">{resource.title}</span>
                            {(resource.description || resource.fileName) && (
                              <span className="mws-row-title__meta">{resource.description || resource.fileName}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>{resource.moduleTitle}</td>
                      <td className="mws-table__nowrap">
                        {resource.type}
                        {resource.duration && <span className="mws-row-title__meta">{resource.duration}</span>}
                      </td>
                      <td className="mws-table__end">
                        {section?.locked ? (
                          <span className="mws-row-locked" title="Finish the previous section first">
                            <Locked size={16} aria-hidden="true" />
                            <span className="cds--visually-hidden">Locked: finish the previous section first</span>
                          </span>
                        ) : canOpen ? (
                          <span className="mws-row-actions">
                            <Button
                              kind="tertiary"
                              size="sm"
                              disabled={busy}
                              aria-label={`Open ${resource.title}`}
                              onClick={() => void handleFile(resource, 'open')}
                            >
                              {busy ? 'Opening...' : 'Open'}
                            </Button>
                            {resource.hasFile && (
                              <Button
                                kind="ghost"
                                size="sm"
                                disabled={busy}
                                aria-label={`Download ${resource.title}`}
                                onClick={() => void handleFile(resource, 'download')}
                              >
                                Download
                              </Button>
                            )}
                          </span>
                        ) : (
                          <span className="mws-row-title__meta">No file attached</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <MaterialViewer
        key={viewing?.resource.id ?? 'none'}
        material={viewing?.resource ?? null}
        onClose={() => setViewing(null)}
        loadFile={viewingPdf ? () => Promise.resolve(viewingPdf) : undefined}
        markingDone={viewing ? busyId === viewing.resource.id : false}
        trackPages={
          viewing && viewingSection?.progressId && !viewingSection.completed
            ? {
                key: slidesProgressKey(viewingSection.progressId, viewing.resource.id),
                onAllSeen: () => handleSectionRead(viewing.resource, viewingSection.progressId!, viewingSection.id),
              }
            : undefined
        }
      />
    </div>
  )
}
