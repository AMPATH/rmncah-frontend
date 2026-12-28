
import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  Button,
  Modal,
  Search,
  Select,
  SelectItem,
  Tag,
} from '@carbon/react'

import {
  Catalog,
  Document,
  Video,
  CheckmarkFilled,
  WarningAlt,
  View,
  ArrowRight,
} from '@carbon/icons-react'

import {
  getProgramLeadModuleLibrary,
} from '../services/program-lead-module-library.service'

import type {
  ModuleLibraryModule,
  ModuleLibraryStatus,
} from '../services/program-lead-module-library.service'

import type {
  LearningMaterialType,
} from '../services/program-lead-learning-materials.service'

import '../styles/program-lead-library.scss'

interface ModuleLibraryPageProps {
  title: string
  onNavigate: (path: string) => void
}

type LibraryFilter =
  | 'all'
  | ModuleLibraryStatus

const getStatusTagType = (
  status: ModuleLibraryStatus,
) => {
  switch (status) {
    case 'Ready':
      return 'green' as const

    case 'Incomplete content':
      return 'red' as const

    default:
      return 'gray' as const
  }
}

const getMaterialTypeLabel = (
  type: LearningMaterialType,
): string => {
  switch (type) {
    case 'EBOOK':
      return 'E-book'

    case 'SLIDES':
      return 'Slides'

    case 'VIDEO':
      return 'Video'

    default:
      return type
  }
}

const ModuleLibraryPage = ({
  title,
  onNavigate,
}: ModuleLibraryPageProps) => {
  const [modules, setModules] = useState<ModuleLibraryModule[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] =
    useState<LibraryFilter>('all')

  const [selectedModule, setSelectedModule] =
    useState<ModuleLibraryModule | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadModuleLibrary() {
      try {
        setLoading(true)
        setError(null)

        const data = await getProgramLeadModuleLibrary()

        if (!cancelled) {
          setModules(data)
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to load the training module library.'

          setError(message)
          setModules([])
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadModuleLibrary()

    return () => {
      cancelled = true
    }
  }, [retryKey])

  const filteredModules = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return modules.filter((module) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        module.title.toLowerCase().includes(normalizedSearch) ||
        module.description.toLowerCase().includes(normalizedSearch) ||
        module.id.toLowerCase().includes(normalizedSearch)

      const matchesStatus =
        statusFilter === 'all' ||
        module.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [modules, searchTerm, statusFilter])

  const statistics = useMemo(
    () => ({
      total: modules.length,
      ready: modules.filter(
        (module) => module.status === 'Ready',
      ).length,
      drafts: modules.filter(
        (module) => module.status === 'Draft',
      ).length,
      incomplete: modules.filter(
        (module) => module.status === 'Incomplete content',
      ).length,
    }),
    [modules],
  )

  const handleOpenDetails = (
    module: ModuleLibraryModule,
  ) => {
    setSelectedModule(module)
  }

  const handleCloseDetails = () => {
    setSelectedModule(null)
  }

  return (
    <div className="program-module-library">
      <header className="program-module-library__header">
        <div>
          <div className="program-module-library__eyebrow">
            PROGRAM CONTENT MANAGEMENT
          </div>

          <h1 className="program-module-library__title">
            {title}
          </h1>

          <p className="program-module-library__description">
            Explore the EmONC curriculum, review module structure and
            monitor the completeness of training content.
          </p>
        </div>

        <Button
          kind="secondary"
          renderIcon={ArrowRight}
          onClick={() =>
            onNavigate('/program-lead/training-modules')
          }
        >
          Manage training modules
        </Button>
      </header>

      <section className="program-module-library__statistics">
        <div className="program-module-library__stat-card">
          <div className="program-module-library__stat-icon">
            <Catalog size={20} />
          </div>

          <div>
            <span className="program-module-library__stat-label">
              Total modules
            </span>

            <strong className="program-module-library__stat-value">
              {loading ? '—' : statistics.total}
            </strong>
          </div>
        </div>

        <div className="program-module-library__stat-card">
          <div className="program-module-library__stat-icon program-module-library__stat-icon--ready">
            <CheckmarkFilled size={20} />
          </div>

          <div>
            <span className="program-module-library__stat-label">
              Ready
            </span>

            <strong className="program-module-library__stat-value">
              {loading ? '—' : statistics.ready}
            </strong>
          </div>
        </div>

        <div className="program-module-library__stat-card">
          <div className="program-module-library__stat-icon">
            <Document size={20} />
          </div>

          <div>
            <span className="program-module-library__stat-label">
              Drafts
            </span>

            <strong className="program-module-library__stat-value">
              {loading ? '—' : statistics.drafts}
            </strong>
          </div>
        </div>

        <div className="program-module-library__stat-card">
          <div className="program-module-library__stat-icon program-module-library__stat-icon--incomplete">
            <WarningAlt size={20} />
          </div>

          <div>
            <span className="program-module-library__stat-label">
              Incomplete
            </span>

            <strong className="program-module-library__stat-value">
              {loading ? '—' : statistics.incomplete}
            </strong>
          </div>
        </div>
      </section>

      <section className="program-module-library__directory">
        <div className="program-module-library__directory-header">
          <div>
            <h2>Training module library</h2>

            <p>
              Browse module sections and learning materials, and review
              content readiness.
            </p>
          </div>

          <Tag type="blue">
            {loading
              ? 'Loading...'
              : `${filteredModules.length} modules`}
          </Tag>
        </div>

        <div className="program-module-library__toolbar">
          <div className="program-module-library__search">
            <Search
              size="lg"
              labelText="Search modules"
              placeholder="Search by module name, description or ID"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
            />
          </div>

          <div className="program-module-library__filter">
            <Select
              id="library-status-filter"
              labelText="Content readiness"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as LibraryFilter,
                )
              }
            >
              <SelectItem value="all" text="All statuses" />
              <SelectItem value="Ready" text="Ready" />
              <SelectItem value="Draft" text="Draft" />
              <SelectItem
                value="Incomplete content"
                text="Incomplete content"
              />
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="program-module-library__empty">
            <Catalog size={32} />

            <h3>Loading module library</h3>

            <p>
              Loading modules and curriculum content from the EmONC
              database.
            </p>
          </div>
        ) : error ? (
          <div className="program-module-library__empty">
            <WarningAlt size={32} />

            <h3>Unable to load module library</h3>

            <p role="alert">
              {error}
            </p>

            <Button
              kind="secondary"
              onClick={() =>
                setRetryKey((current) => current + 1)
              }
            >
              Retry
            </Button>
          </div>
        ) : filteredModules.length === 0 ? (
          <div className="program-module-library__empty">
            <Catalog size={32} />

            <h3>
              {modules.length === 0
                ? 'No training modules available'
                : 'No modules found'}
            </h3>

            <p>
              {modules.length === 0
                ? 'There are currently no training modules available from the EmONC database.'
                : 'Try another search term or change the content readiness filter.'}
            </p>
          </div>
        ) : (
          <div className="program-module-library__grid">
            {filteredModules.map((module) => (
              <article
                className="program-module-library__card"
                key={module.id}
              >
                <div className="program-module-library__card-top">
                  <div className="program-module-library__card-icon">
                    <Catalog size={22} />
                  </div>

                  <Tag type={getStatusTagType(module.status)}>
                    {module.status}
                  </Tag>
                </div>

                <div className="program-module-library__card-content">
                  <span className="program-module-library__module-id">
                    {module.id}
                  </span>

                  <h3>{module.title}</h3>

                  <p className="program-module-library__category">
                    {module.description || 'No description provided.'}
                  </p>

                  <p className="program-module-library__card-description">
                    {module.sections.length} sections ·{' '}
                    {module.materials.length} learning materials
                  </p>
                </div>

                {!module.isReady && (
                  <div className="program-module-library__readiness program-module-library__readiness--warning">
                    <WarningAlt size={16} />

                    <span>
                      {module.sections.length === 0
                        ? 'No sections have been added yet.'
                        : module.sectionsMissingPdf === 1
                          ? '1 section still needs its PDF.'
                          : `${module.sectionsMissingPdf} sections still need their PDF.`}
                    </span>
                  </div>
                )}

                <div className="program-module-library__card-actions">
                  <Button
                    kind="ghost"
                    size="sm"
                    renderIcon={View}
                    onClick={() => handleOpenDetails(module)}
                  >
                    Preview
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={selectedModule !== null}
        modalHeading={selectedModule?.title ?? 'Module details'}
        modalLabel="CURRICULUM OVERVIEW"
        primaryButtonText="Close"
        onRequestClose={handleCloseDetails}
        onRequestSubmit={handleCloseDetails}
      >
        {selectedModule && (
          <div className="program-module-library__preview">
            <div className="program-module-library__preview-summary">
              <div>
                <span>Module ID</span>
                <strong>{selectedModule.id}</strong>
              </div>

              <div>
                <span>Description</span>
                <strong>
                  {selectedModule.description || 'Not provided'}
                </strong>
              </div>

              <div>
                <span>Content readiness</span>

                <Tag type={getStatusTagType(selectedModule.status)}>
                  {selectedModule.status}
                </Tag>
              </div>
            </div>

            <div className="program-module-library__preview-section">
              <div className="program-module-library__preview-heading">
                <h3>Module sections</h3>

                <Button
                  kind="ghost"
                  size="sm"
                  onClick={() => {
                    handleCloseDetails()
                    onNavigate('/program-lead/module-sections')
                  }}
                >
                  Manage sections
                </Button>
              </div>

              {selectedModule.sections.length === 0 ? (
                <p className="program-module-library__preview-empty">
                  No sections have been added to this module.
                </p>
              ) : (
                <ol className="program-module-library__section-list">
                  {selectedModule.sections.map((section) => (
                    <li key={section.id}>
                      <div>
                        <strong>{section.title}</strong>
                        <p>{section.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="program-module-library__preview-section">
              <div className="program-module-library__preview-heading">
                <h3>Learning materials</h3>

                <Button
                  kind="ghost"
                  size="sm"
                  onClick={() => {
                    handleCloseDetails()
                    onNavigate('/program-lead/learning-materials')
                  }}
                >
                  Manage materials
                </Button>
              </div>

              {selectedModule.materials.length === 0 ? (
                <p className="program-module-library__preview-empty">
                  No learning materials have been added to this module.
                </p>
              ) : (
                <div className="program-module-library__material-list">
                  {selectedModule.materials.map((material) => {
                    const materialTypeLabel =
                      getMaterialTypeLabel(material.type)

                    return (
                      <div
                        className="program-module-library__material-item"
                        key={material.id}
                      >
                        <div className="program-module-library__material-icon">
                          {material.type === 'VIDEO' ? (
                            <Video size={20} />
                          ) : (
                            <Document size={20} />
                          )}
                        </div>

                        <div>
                          <strong>{material.title}</strong>

                          <span>
                            {materialTypeLabel} ·{' '}
                            {material.fileName || 'External resource'}
                          </span>
                        </div>

                        <Tag type="gray">
                          {materialTypeLabel}
                        </Tag>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default ModuleLibraryPage
