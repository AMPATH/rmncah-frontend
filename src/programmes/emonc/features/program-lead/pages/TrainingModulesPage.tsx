
import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  InlineNotification,
  Modal,
  Search,
  Select,
  SelectItem,
  Tag,
  TextInput,
  TextArea,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@carbon/react'

import {
  Add,
  Edit,
  Document,
  DocumentMultiple_01,
  CheckmarkFilled,
  DocumentImport,
  TrashCan,
} from '@carbon/icons-react'

import {
  createProgramLeadTrainingModule,
  deleteProgramLeadTrainingModule,
  getProgramLeadTrainingModules,
  publishProgramLeadTrainingModule,
  unpublishProgramLeadTrainingModule,
  updateProgramLeadTrainingModule,
} from '../services/program-lead-training-modules.service.ts'

import type {
  ProgramLeadTrainingModule,
  TrainingModulePayload,
} from '../services/program-lead-training-modules.service.ts'

import ImportPdfModal from '../components/import/ImportPdfModal'

import '../styles/program-lead-modules.scss'

interface TrainingModulesPageProps {
  title: string
  onNavigate: (path: string) => void
}

type StatusFilter = 'all' | 'Draft' | 'Published'

const tableHeaders = [
  'Module ID',
  'Training module',
  'Sections',
  'Materials',
  'Status',
  'Last updated',
  'Actions',
]

const getStatusTagType = (status: ProgramLeadTrainingModule['status']) => {
  return status === 'Published' ? 'green' as const : 'gray' as const
}

const formatDate = (date: string | null | undefined) => {
  if (!date) return '—'

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return '—'
  }

  return parsedDate.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatDuration = (minutes: number | null) => {
  if (minutes === null || minutes <= 0) return '—'

  if (minutes < 60) {
    return `${minutes} minutes`
  }

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (remainingMinutes === 0) {
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  }

  return `${hours}h ${remainingMinutes}m`
}

const getErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

const TrainingModulesPage = ({
  title,
  onNavigate,
}: TrainingModulesPageProps) => {
  const [modules, setModules] = useState<ProgramLeadTrainingModule[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isActing, setIsActing] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] =
    useState<ProgramLeadTrainingModule | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [importMessage, setImportMessage] = useState<string | null>(null)

  const [actionError, setActionError] = useState<string | null>(null)

  const [editingModule, setEditingModule] =
    useState<ProgramLeadTrainingModule | null>(null)

  const [selectedModuleId, setSelectedModuleId] =
    useState<string | null>(null)

  const [moduleTitle, setModuleTitle] = useState('')
  const [moduleDescription, setModuleDescription] = useState('')
  const [learningObjectives, setLearningObjectives] = useState('')
  const [estimatedDuration, setEstimatedDuration] = useState('')

  const selectedModule = useMemo(() => {
    if (!selectedModuleId) return null

    return modules.find((module) => module.id === selectedModuleId) ?? null
  }, [modules, selectedModuleId])

  const filteredModules = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return modules.filter((module) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        module.title.toLowerCase().includes(normalizedSearch) ||
        module.description.toLowerCase().includes(normalizedSearch) ||
        module.id.toLowerCase().includes(normalizedSearch)

      const matchesStatus =
        statusFilter === 'all' || module.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [modules, searchTerm, statusFilter])

  const statistics = useMemo(() => ({
    total: modules.length,
    published: modules.filter(
      (module) => module.status === 'Published',
    ).length,
    drafts: modules.filter(
      (module) => module.status === 'Draft',
    ).length,
  }), [modules])

  const refreshModules = async () => {
    const result = await getProgramLeadTrainingModules()
    setModules(result)
    setLoadError(null)
  }

  useEffect(() => {
    let isMounted = true

    getProgramLeadTrainingModules()
      .then((result) => {
        if (!isMounted) return

        setModules(result)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (!isMounted) return

        setLoadError(
          getErrorMessage(
            error,
            'Training modules could not be loaded.',
          ),
        )
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  const resetForm = () => {
    setModuleTitle('')
    setModuleDescription('')
    setLearningObjectives('')
    setEstimatedDuration('')
    setEditingModule(null)
    setActionError(null)
  }

  const openCreateModal = () => {
    resetForm()
    setIsDetailsModalOpen(false)
    setSelectedModuleId(null)
    setIsFormModalOpen(true)
  }

  const openEditModal = (module: ProgramLeadTrainingModule) => {
    if (module.status === 'Published') return

    resetForm()
    setEditingModule(module)
    setModuleTitle(module.title)
    setModuleDescription(module.description)
    setLearningObjectives(module.learningObjectives ?? '')
    setEstimatedDuration(
      module.estimatedDurationMinutes === null
        ? ''
        : String(module.estimatedDurationMinutes),
    )

    setIsDetailsModalOpen(false)
    setSelectedModuleId(null)
    setIsFormModalOpen(true)
  }

  const closeFormModal = () => {
    if (isSaving) return

    setIsFormModalOpen(false)
    resetForm()
  }

  const buildPayload = (): TrainingModulePayload | null => {
    const trimmedTitle = moduleTitle.trim()
    const trimmedDescription = moduleDescription.trim()
    const trimmedObjectives = learningObjectives.trim()
    const durationValue = estimatedDuration.trim()

    if (!trimmedTitle || !trimmedDescription) {
      setActionError('Module title and description are required.')
      return null
    }

    let duration: number | undefined

    if (durationValue) {
      duration = Number(durationValue)

      if (!Number.isInteger(duration) || duration < 1) {
        setActionError(
          'Estimated duration must be a whole number greater than zero.',
        )
        return null
      }
    }

    const payload: TrainingModulePayload = {
      title: trimmedTitle,
      description: trimmedDescription,
    }

    if (trimmedObjectives) {
      payload.learningObjectives = trimmedObjectives
    }

    if (duration !== undefined) {
      payload.estimatedDurationMinutes = duration
    }

    return payload
  }

  const handleSaveModule = async () => {
    if (isSaving) return

    const payload = buildPayload()

    if (!payload) return

    setIsSaving(true)
    setActionError(null)

    try {
      if (editingModule) {
        await updateProgramLeadTrainingModule(
          editingModule.id,
          payload,
        )
      } else {
        await createProgramLeadTrainingModule(payload)
      }

      setIsFormModalOpen(false)
      resetForm()

      try {
        await refreshModules()
      } catch (refreshError) {
        setLoadError(
          getErrorMessage(
            refreshError,
            'The module was saved, but the module list could not be refreshed.',
          ),
        )
      }
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'The training module could not be saved.',
        ),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleViewModule = (module: ProgramLeadTrainingModule) => {
    setSelectedModuleId(module.id)
    setActionError(null)
    setIsDetailsModalOpen(true)
  }

  const closeDetailsModal = () => {
    if (isActing) return

    setIsDetailsModalOpen(false)
    setSelectedModuleId(null)
    setActionError(null)
  }

  const handlePublishToggle = async (
    module: ProgramLeadTrainingModule,
  ) => {
    if (isActing) return

    setIsActing(true)
    setActionError(null)

    try {
      if (module.status === 'Published') {
        await unpublishProgramLeadTrainingModule(module.id)
      } else {
        await publishProgramLeadTrainingModule(module.id)
      }

      try {
        await refreshModules()
      } catch (refreshError) {
        setLoadError(
          getErrorMessage(
            refreshError,
            'The module status was updated, but the list could not be refreshed.',
          ),
        )
      }
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'The module status could not be updated.',
        ),
      )
    } finally {
      setIsActing(false)
    }
  }

  // Ask before deleting; a published module is unpublished first.
  const handleDeleteModule = (module: ProgramLeadTrainingModule) => {
    if (isActing) return

    setIsDetailsModalOpen(false)
    setDeleteError(null)
    setDeleteTarget(module)
  }

  const confirmDeleteModule = async () => {
    const module = deleteTarget
    if (!module || isActing) return

    setIsActing(true)
    setDeleteError(null)

    let unpublished = false

    try {
      if (module.status === 'Published') {
        await unpublishProgramLeadTrainingModule(module.id)
        unpublished = true
      }

      await deleteProgramLeadTrainingModule(module.id)

      setDeleteTarget(null)
      setSelectedModuleId(null)
    } catch (error) {
      const message = getErrorMessage(
        error,
        'The training module could not be deleted.',
      )

      // The backend refuses while cohorts still have the module. It does
      // not always say so, and may answer with a plain server error.
      const inUse = /cohort|foreign key|constraint|in use/i.test(message)
      const serverError = /internal server error/i.test(message)

      setDeleteError(
        [
          inUse
            ? 'This module is given to one or more cohorts. Their mentors must remove it from those cohorts before it can be deleted.'
            : serverError
              ? 'The module could not be deleted. The most likely reason is that it is still given to one or more cohorts; their mentors must remove it from those cohorts first.'
              : message,
          unpublished
            ? 'The module was unpublished but not deleted.'
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      )
    } finally {
      setIsActing(false)

      try {
        await refreshModules()
      } catch (refreshError) {
        setLoadError(
          getErrorMessage(
            refreshError,
            'The module list could not be refreshed.',
          ),
        )
      }
    }
  }

  const openModuleSections = () => {
    closeDetailsModal()
    onNavigate('/program-lead/module-sections')
  }

  const openLearningMaterials = () => {
    closeDetailsModal()
    onNavigate('/program-lead/learning-materials')
  }

  const handleRetry = async () => {
    setLoading(true)
    setLoadError(null)

    try {
      await refreshModules()
    } catch (error) {
      setLoadError(
        getErrorMessage(
          error,
          'Training modules could not be loaded.',
        ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="program-modules">
      <div className="program-modules__header">
        <div>
          <div className="program-modules__eyebrow">
            PROGRAM CONTENT MANAGEMENT
          </div>

          <h1 className="program-modules__title">{title}</h1>

          <p className="program-modules__description">
            Create, organize and maintain the EmONC training modules used
            throughout the mentorship programme.
          </p>
        </div>

        <div className="program-modules__header-actions">
          <Button
            kind="tertiary"
            renderIcon={DocumentImport}
            onClick={() => setIsImportOpen(true)}
            disabled={loading}
          >
            Import from PDF
          </Button>

          <Button
            renderIcon={Add}
            onClick={openCreateModal}
            disabled={loading}
          >
            Create module
          </Button>
        </div>
      </div>

      {importMessage && (
        <InlineNotification
          kind="success"
          lowContrast
          title="Import finished."
          subtitle={importMessage}
          onCloseButtonClick={() => setImportMessage(null)}
        />
      )}

      <Modal
        open={deleteTarget !== null}
        danger
        size="sm"
        modalHeading={deleteTarget ? `Delete "${deleteTarget.title}"?` : ''}
        primaryButtonText={isActing ? 'Deleting...' : 'Delete module'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={isActing}
        onRequestSubmit={() => void confirmDeleteModule()}
        onRequestClose={() => {
          if (!isActing) setDeleteTarget(null)
        }}
      >
        <p className="program-modules__delete-text">
          The module, its sections, learning materials and quizzes will be
          deleted. This cannot be undone.
        </p>

        {deleteTarget?.status === 'Published' && (
          <p className="program-modules__delete-text">
            This module is published. It will be unpublished first, so
            mentors can no longer give it to cohorts.
          </p>
        )}

        {deleteError && (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="Not deleted."
            subtitle={deleteError}
          />
        )}
      </Modal>

      <ImportPdfModal
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={(message) => {
          setImportMessage(message)
          void refreshModules().catch(() => undefined)
        }}
      />

      {loadError && (
        <div className="program-modules__notice" role="alert">
          <span className="program-modules__notice-indicator" />
          <div>
            <p>{loadError}</p>
            <Button
              kind="tertiary"
              size="sm"
              onClick={handleRetry}
              disabled={loading}
            >
              Retry
            </Button>
          </div>
        </div>
      )}

      <section className="program-modules__statistics">
        <div className="program-modules__stat-card">
          <div className="program-modules__stat-icon">
            <Document size={20} />
          </div>

          <div>
            <span className="program-modules__stat-label">
              Total modules
            </span>

            <strong className="program-modules__stat-value">
              {loading ? '—' : statistics.total}
            </strong>
          </div>
        </div>

        <div className="program-modules__stat-card">
          <div className="program-modules__stat-icon program-modules__stat-icon--completed">
            <CheckmarkFilled size={20} />
          </div>

          <div>
            <span className="program-modules__stat-label">
              Published
            </span>

            <strong className="program-modules__stat-value">
              {loading ? '—' : statistics.published}
            </strong>
          </div>
        </div>

        <div className="program-modules__stat-card">
          <div className="program-modules__stat-icon">
            <DocumentMultiple_01 size={20} />
          </div>

          <div>
            <span className="program-modules__stat-label">
              Drafts
            </span>

            <strong className="program-modules__stat-value">
              {loading ? '—' : statistics.drafts}
            </strong>
          </div>
        </div>
      </section>

      <section className="program-modules__directory">
        <div className="program-modules__directory-header">
          <div>
            <h2>Training module directory</h2>

            <p>
              Browse and manage the training modules available to the
              mentorship programme.
            </p>
          </div>

          <span className="program-modules__record-count">
            {loading
              ? 'Loading modules...'
              : `${filteredModules.length} of ${modules.length} modules`}
          </span>
        </div>

        <div className="program-modules__toolbar">
          <div className="program-modules__search">
            <Search
              id="module-search"
              labelText="Search modules"
              placeholder="Search by module name, description or ID"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="program-modules__filter">
            <Select
              id="module-status-filter"
              labelText="Filter by status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
            >
              <SelectItem value="all" text="All statuses" />
              <SelectItem value="Draft" text="Draft" />
              <SelectItem value="Published" text="Published" />
            </Select>
          </div>
        </div>

        <div className="program-modules__table-container">
          <Table size="lg" useZebraStyles={false}>
            <TableHead>
              <TableRow>
                {tableHeaders.map((header) => (
                  <TableHeader key={header}>
                    {header}
                  </TableHeader>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="program-modules__empty">
                      Loading training modules...
                    </div>
                  </TableCell>
                </TableRow>
              ) : loadError ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="program-modules__empty">
                      The module list is unavailable.
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {filteredModules.map((module) => (
                    <TableRow key={module.id}>
                      <TableCell>
                        <span className="program-modules__module-id">
                          {module.id}
                        </span>
                      </TableCell>

                      <TableCell>
                        <button
                          type="button"
                          className="program-modules__module-name"
                          onClick={() => handleViewModule(module)}
                        >
                          {module.title}
                        </button>
                      </TableCell>

                      <TableCell>
                        {module.sectionsCount === null
                          ? '—'
                          : module.sectionsCount}
                      </TableCell>

                      <TableCell>
                        {module.materialsCount === null
                          ? '—'
                          : module.materialsCount}
                      </TableCell>

                      <TableCell>
                        <Tag type={getStatusTagType(module.status)}>
                          {module.status}
                        </Tag>
                      </TableCell>

                      <TableCell>
                        {formatDate(module.updatedAt)}
                      </TableCell>

                      <TableCell>
                        <div className="program-modules__row-actions">
                          <Button
                            kind="ghost"
                            size="sm"
                            onClick={() => handleViewModule(module)}
                          >
                            View
                          </Button>

                          {module.status === 'Draft' && (
                            <Button
                              kind="ghost"
                              size="sm"
                              renderIcon={Edit}
                              iconDescription="Edit module"
                              hasIconOnly
                              onClick={() => openEditModal(module)}
                            />
                          )}

                          <Button
                            kind="ghost"
                            size="sm"
                            renderIcon={TrashCan}
                            iconDescription={`Delete ${module.title}`}
                            hasIconOnly
                            disabled={isActing}
                            onClick={() => handleDeleteModule(module)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}

                  {filteredModules.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <div className="program-modules__empty">
                          <Document size={28} />

                          <strong>
                            {modules.length === 0
                              ? 'No training modules available'
                              : 'No training modules found'}
                          </strong>

                          <p>
                            {modules.length === 0
                              ? 'There are currently no training modules in the backend.'
                              : 'Try changing your search or status filter.'}
                          </p>

                          {modules.length === 0 && (
                            <Button
                              kind="tertiary"
                              size="sm"
                              renderIcon={Add}
                              onClick={openCreateModal}
                            >
                              Create module
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="program-modules__management">
        <div className="program-modules__management-copy">
          <h2>Continue building your training content</h2>

          <p>
            Modules are organized into sections, each with its own PDF, and
            can add videos and other learning materials. Every section needs
            its PDF before a module can be published.
          </p>
        </div>

        <div className="program-modules__management-actions">
          <Button
            kind="tertiary"
            renderIcon={DocumentMultiple_01}
            onClick={openModuleSections}
          >
            Manage module sections
          </Button>

          <Button
            kind="tertiary"
            renderIcon={Document}
            onClick={openLearningMaterials}
          >
            Manage learning materials
          </Button>
        </div>
      </section>

      <Modal
        open={isDetailsModalOpen}
        modalHeading="Training module details"
        primaryButtonText="Close"
        onRequestClose={closeDetailsModal}
        onRequestSubmit={closeDetailsModal}
      >
        {selectedModule && (
          <div className="program-modules__details">
            <h3>{selectedModule.title}</h3>

            <p>{selectedModule.id}</p>

            <div className="program-modules__details-grid">
              <div>
                <span>Status</span>
                <Tag type={getStatusTagType(selectedModule.status)}>
                  {selectedModule.status}
                </Tag>
              </div>

              <div>
                <span>Module sections</span>
                <strong>
                  {selectedModule.sectionsCount === null
                    ? 'Unavailable'
                    : selectedModule.sectionsCount}
                </strong>
              </div>

              <div>
                <span>Learning materials</span>
                <strong>
                  {selectedModule.materialsCount === null
                    ? 'Unavailable'
                    : selectedModule.materialsCount}
                </strong>
              </div>

              <div>
                <span>Estimated duration</span>
                <strong>
                  {formatDuration(selectedModule.estimatedDurationMinutes)}
                </strong>
              </div>

              <div>
                <span>Last updated</span>
                <strong>{formatDate(selectedModule.updatedAt)}</strong>
              </div>
            </div>

            <div className="program-modules__details-copy">
              <span>Description</span>
              <p>
                {selectedModule.description || 'No description provided.'}
              </p>
            </div>

            <div className="program-modules__details-copy">
              <span>Learning objectives</span>
              <p>
                {selectedModule.learningObjectives ||
                  'No learning objectives provided.'}
              </p>
            </div>

            {actionError && (
              <p className="program-modules__action-error" role="alert">
                {actionError}
              </p>
            )}

            <div className="program-modules__details-footer">
              <Button
                kind="tertiary"
                onClick={openModuleSections}
                disabled={isActing}
              >
                Manage module sections
              </Button>

              <Button
                kind="tertiary"
                onClick={openLearningMaterials}
                disabled={isActing}
              >
                Manage learning materials
              </Button>

              {selectedModule.status === 'Draft' ? (
                <>
                  <Button
                    kind="tertiary"
                    renderIcon={Edit}
                    onClick={() => openEditModal(selectedModule)}
                    disabled={isActing}
                  >
                    Edit module
                  </Button>

                  <Button
                    kind="danger--tertiary"
                    onClick={() => handleDeleteModule(selectedModule)}
                    disabled={isActing}
                  >
                    Delete module
                  </Button>

                  <Button
                    onClick={() => handlePublishToggle(selectedModule)}
                    disabled={isActing}
                  >
                    {isActing ? 'Publishing...' : 'Publish module'}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    kind="danger--tertiary"
                    onClick={() => handleDeleteModule(selectedModule)}
                    disabled={isActing}
                  >
                    Delete module
                  </Button>

                  <Button
                    kind="tertiary"
                    onClick={() => handlePublishToggle(selectedModule)}
                    disabled={isActing}
                  >
                    {isActing ? 'Unpublishing...' : 'Unpublish module'}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={isFormModalOpen}
        modalHeading={
          editingModule ? 'Edit training module' : 'Create training module'
        }
        primaryButtonText={
          isSaving
            ? 'Saving...'
            : editingModule
              ? 'Save changes'
              : 'Create module'
        }
        secondaryButtonText="Cancel"
        primaryButtonDisabled={
          !moduleTitle.trim() || !moduleDescription.trim() || isSaving
        }
        onRequestClose={closeFormModal}
        onRequestSubmit={handleSaveModule}
      >
        <div className="program-modules__form">
          <p>
            Provide the training module information. You can manage its
            sections and learning materials separately.
          </p>

          <TextInput
            id="training-module-title"
            labelText="Module title"
            placeholder="e.g. Basic Emergency Obstetric Care"
            value={moduleTitle}
            onChange={(event) => setModuleTitle(event.target.value)}
            disabled={isSaving}
            required
          />

          <TextArea
            id="training-module-description"
            labelText="Description"
            placeholder="Describe the purpose and scope of this training module."
            value={moduleDescription}
            onChange={(event) => setModuleDescription(event.target.value)}
            disabled={isSaving}
            rows={4}
            required
          />

          <TextArea
            id="training-module-objectives"
            labelText="Learning objectives"
            placeholder="Describe what learners should be able to do after completing this module."
            value={learningObjectives}
            onChange={(event) => setLearningObjectives(event.target.value)}
            disabled={isSaving}
            rows={4}
          />

          <TextInput
            id="training-module-duration"
            labelText="Estimated duration (minutes)"
            placeholder="e.g. 120"
            type="number"
            min={1}
            value={estimatedDuration}
            onChange={(event) => setEstimatedDuration(event.target.value)}
            disabled={isSaving}
          />

          <div className="program-modules__form-note">
            New modules are created as drafts. A module can only be published
            when it has at least one section and every section has its own
            PDF.
          </div>

          {actionError && (
            <p className="program-modules__action-error" role="alert">
              {actionError}
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}

export default TrainingModulesPage
