import { useEffect, useMemo, useRef, useState } from 'react'

import {
  Button,
  Modal,
  Select,
  SelectItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tag,
  TextInput,
  TextArea,
} from '@carbon/react'

import {
  Add,
  Edit,
  TrashCan,
  ArrowUp,
  ArrowDown,
  Document,
  DocumentPdf,
  CheckmarkFilled,
  Upload,
  Close,
} from '@carbon/icons-react'

import type { ProgramLeadTrainingModule } from '../services/program-lead-training-modules.service'

import {
  createProgramLeadModuleSection,
  deleteProgramLeadModuleSection,
  getProgramLeadModuleSectionsData,
  removeProgramLeadSectionPdf,
  reorderProgramLeadModuleSections,
  SECTION_PDF_MAX_MB,
  sectionPdfProblem,
  updateProgramLeadModuleSection,
  uploadProgramLeadSectionPdf,
  type ProgramLeadModuleSection,
} from '../services/program-lead-module-sections.service'

import '../styles/program-lead-sections.scss'

interface ModuleSectionsPageProps {
  title: string
}

const formatDate = (date: string) => {
  if (!date) return '—'

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return date
  }

  return parsedDate.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

// "2.4 MB", "830 KB"
const formatSize = (bytes: number | null) => {
  if (!bytes) return ''
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const getErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  return error instanceof Error ? error.message : fallback
}

const ModuleSectionsPage = ({
  title,
}: ModuleSectionsPageProps) => {
  const [modules, setModules] = useState<
    ProgramLeadTrainingModule[]
  >([])

  const [sections, setSections] = useState<
    ProgramLeadModuleSection[]
  >([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedModuleId, setSelectedModuleId] = useState('')

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const [editingSection, setEditingSection] =
    useState<ProgramLeadModuleSection | null>(null)

  const [sectionToDelete, setSectionToDelete] =
    useState<ProgramLeadModuleSection | null>(null)

  const [sectionTitle, setSectionTitle] = useState('')
  const [sectionDescription, setSectionDescription] = useState('')

  const [actionError, setActionError] = useState<string | null>(null)

  // Section PDFs: the section a PDF is being chosen for, and the one saving.
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const [pdfSectionId, setPdfSectionId] = useState<string | null>(null)
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null)
  const [sectionPdfToRemove, setSectionPdfToRemove] =
    useState<ProgramLeadModuleSection | null>(null)

  const selectedModule = useMemo(() => {
    return (
      modules.find((module) => module.id === selectedModuleId) ??
      modules[0]
    )
  }, [modules, selectedModuleId])

  const activeModuleId = selectedModule?.id ?? ''

  const moduleSections = useMemo(() => {
    return sections
      .filter(
        (section) =>
          section.trainingModuleId === activeModuleId,
      )
      .sort((a, b) => a.displayOrder - b.displayOrder)
  }, [sections, activeModuleId])

  const statistics = useMemo(() => {
    const modulesWithSections = new Set(
      sections
        .filter((section) => section.isActive)
        .map((section) => section.trainingModuleId),
    )

    return {
      totalSections: sections.filter(
        (section) => section.isActive,
      ).length,
      modulesWithSections: modulesWithSections.size,
      modulesWithoutSections: Math.max(
        modules.length - modulesWithSections.size,
        0,
      ),
    }
  }, [sections, modules])

  const isModuleEditable = selectedModule?.status === 'Draft'

  const sectionsMissingPdf = moduleSections.filter(
    (section) => section.isActive && !section.pdf,
  ).length

  const loadData = async () => {
    const data = await getProgramLeadModuleSectionsData()

    setModules(data.modules)
    setSections(data.sections)
  }

  useEffect(() => {
    let isCurrent = true

    const loadInitialData = async () => {
      try {
        const data = await getProgramLeadModuleSectionsData()

        if (!isCurrent) return

        setModules(data.modules)
        setSections(data.sections)
        setError(null)
      } catch (loadError) {
        if (!isCurrent) return

        setError(
          getErrorMessage(
            loadError,
            'Unable to load training modules and sections.',
          ),
        )
      } finally {
        if (isCurrent) {
          setLoading(false)
        }
      }
    }

    void loadInitialData()

    return () => {
      isCurrent = false
    }
  }, [])

  const refreshData = async () => {
    try {
      await loadData()
      setError(null)
    } catch (refreshError) {
      setError(
        getErrorMessage(
          refreshError,
          'The latest module section data could not be loaded.',
        ),
      )

      throw refreshError
    }
  }

  const openCreateModal = () => {
    if (!isModuleEditable) return

    setEditingSection(null)
    setSectionTitle('')
    setSectionDescription('')
    setActionError(null)
    setIsModalOpen(true)
  }

  const openEditModal = (section: ProgramLeadModuleSection) => {
    if (!isModuleEditable) return

    setEditingSection(section)
    setSectionTitle(section.title)
    setSectionDescription(section.description)
    setActionError(null)
    setIsModalOpen(true)
  }

  const closeModal = () => {
    if (isSaving) return

    setIsModalOpen(false)
    setEditingSection(null)
    setSectionTitle('')
    setSectionDescription('')
    setActionError(null)
  }

  const handleSaveSection = async () => {
    const trimmedTitle = sectionTitle.trim()

    if (
      !trimmedTitle ||
      !activeModuleId ||
      !isModuleEditable ||
      isSaving
    ) {
      return
    }

    setIsSaving(true)
    setActionError(null)

    try {
      if (editingSection) {
        await updateProgramLeadModuleSection(
          editingSection.id,
          {
            title: trimmedTitle,
            description: sectionDescription.trim(),
          },
        )
      } else {
        const nextDisplayOrder =
          moduleSections.reduce(
            (highest, section) =>
              Math.max(highest, section.displayOrder),
            0,
          ) + 1

        await createProgramLeadModuleSection({
          trainingModuleId: activeModuleId,
          title: trimmedTitle,
          description: sectionDescription.trim(),
          displayOrder: nextDisplayOrder,
        })
      }

      setIsModalOpen(false)
      setEditingSection(null)
      setSectionTitle('')
      setSectionDescription('')

      await refreshData()
    } catch (saveError) {
      setActionError(
        getErrorMessage(
          saveError,
          'Unable to save the module section. Please try again.',
        ),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleMoveSection = async (
    sectionId: string,
    direction: 'up' | 'down',
  ) => {
    if (isSaving || !isModuleEditable) return

    const currentIndex = moduleSections.findIndex(
      (section) => section.id === sectionId,
    )

    if (currentIndex === -1) return

    const nextIndex =
      direction === 'up' ? currentIndex - 1 : currentIndex + 1

    if (nextIndex < 0 || nextIndex >= moduleSections.length) {
      return
    }

    const reorderedSections = [...moduleSections]

    const [movedSection] = reorderedSections.splice(
      currentIndex,
      1,
    )

    reorderedSections.splice(nextIndex, 0, movedSection)

    setIsSaving(true)
    setActionError(null)

    try {
      await reorderProgramLeadModuleSections(reorderedSections)
      await refreshData()
    } catch (reorderError) {
      setActionError(
        getErrorMessage(
          reorderError,
          'Unable to reorder the module sections.',
        ),
      )

      try {
        await refreshData()
      } catch {
        // The original error is already displayed.
      }
    } finally {
      setIsSaving(false)
    }
  }

  const choosePdf = (section: ProgramLeadModuleSection) => {
    if (!isModuleEditable || pdfBusyId) return

    setActionError(null)
    setPdfSectionId(section.id)
    pdfInputRef.current?.click()
  }

  const handlePdfChosen = async (file: File | undefined) => {
    const sectionId = pdfSectionId

    if (pdfInputRef.current) pdfInputRef.current.value = ''
    setPdfSectionId(null)

    if (!file || !sectionId) return

    const problem = sectionPdfProblem(file)

    if (problem) {
      setActionError(problem)
      return
    }

    setPdfBusyId(sectionId)
    setActionError(null)

    try {
      await uploadProgramLeadSectionPdf(sectionId, file)
      await refreshData()
    } catch (uploadError) {
      setActionError(
        getErrorMessage(uploadError, 'The PDF could not be uploaded.'),
      )
    } finally {
      setPdfBusyId(null)
    }
  }

  const handleRemovePdf = async () => {
    const section = sectionPdfToRemove

    if (!section || pdfBusyId || !isModuleEditable) return

    setPdfBusyId(section.id)
    setActionError(null)

    try {
      await removeProgramLeadSectionPdf(section.id)
      setSectionPdfToRemove(null)
      await refreshData()
    } catch (removeError) {
      setActionError(
        getErrorMessage(removeError, 'The PDF could not be removed.'),
      )
      setSectionPdfToRemove(null)
    } finally {
      setPdfBusyId(null)
    }
  }

  const handleDeleteSection = async () => {
    if (
      !sectionToDelete ||
      isSaving ||
      !isModuleEditable
    ) {
      return
    }

    setIsSaving(true)
    setActionError(null)

    try {
      const remainingSections = moduleSections.filter(
        (section) => section.id !== sectionToDelete.id,
      )

      await deleteProgramLeadModuleSection(sectionToDelete.id)

      if (remainingSections.length > 0) {
        await reorderProgramLeadModuleSections(
          remainingSections,
        )
      }

      setSectionToDelete(null)
      await refreshData()
    } catch (deleteError) {
      setActionError(
        getErrorMessage(
          deleteError,
          'Unable to delete the module section.',
        ),
      )

      try {
        await refreshData()
      } catch {
        // The original error is already displayed.
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="program-sections">
      <header className="program-sections__header">
        <div>
          <span className="program-sections__eyebrow">
            PROGRAM CONTENT MANAGEMENT
          </span>

          <h1 className="program-sections__title">{title}</h1>

          <p className="program-sections__description">
            Organize training modules into structured learning sections.
            Define the sequence in which mentors will deliver the content.
          </p>
        </div>

        <Button
          renderIcon={Add}
          onClick={openCreateModal}
          disabled={
            !activeModuleId ||
            loading ||
            !isModuleEditable ||
            isSaving
          }
        >
          Add section
        </Button>
      </header>

      {(error || actionError) && (
        <div className="program-sections__notice" role="alert">
          <span />
          <p>{actionError || error}</p>
        </div>
      )}

      <section className="program-sections__statistics">
        <div className="program-sections__stat-card">
          <div className="program-sections__stat-icon">
            <Document size={20} />
          </div>

          <div>
            <span>Total sections</span>
            <strong>{loading ? '—' : statistics.totalSections}</strong>
          </div>
        </div>

        <div className="program-sections__stat-card">
          <div className="program-sections__stat-icon program-sections__stat-icon--complete">
            <CheckmarkFilled size={20} />
          </div>

          <div>
            <span>Modules with sections</span>
            <strong>
              {loading ? '—' : statistics.modulesWithSections}
            </strong>
          </div>
        </div>

        <div className="program-sections__stat-card">
          <div className="program-sections__stat-icon program-sections__stat-icon--empty">
            <Document size={20} />
          </div>

          <div>
            <span>Modules without sections</span>
            <strong>
              {loading ? '—' : statistics.modulesWithoutSections}
            </strong>
          </div>
        </div>
      </section>

      <section className="program-sections__workspace">
        <div className="program-sections__workspace-header">
          <div>
            <h2>Section management</h2>

            <p>
              Select a training module to manage its learning sections.
            </p>
          </div>
        </div>

        <div className="program-sections__module-selector">
          <Select
            id="sections-module-selector"
            labelText="Select training module"
            value={activeModuleId}
            disabled={loading || modules.length === 0 || isSaving}
            onChange={(event) =>
              setSelectedModuleId(event.target.value)
            }
          >
            {modules.map((module) => (
              <SelectItem
                key={module.id}
                value={module.id}
                text={module.title}
              />
            ))}
          </Select>
        </div>

        {loading ? (
          <div className="program-sections__empty">
            Loading curriculum sections...
          </div>
        ) : error && modules.length === 0 ? (
          <div className="program-sections__empty">
            <Document size={30} />

            <strong>Training modules are unavailable</strong>

            <p>
              The module and section information could not be retrieved.
              Please try again.
            </p>

            <Button
              size="sm"
              onClick={() => {
                setLoading(true)
                void refreshData()
                  .catch(() => undefined)
                  .finally(() => setLoading(false))
              }}
            >
              Retry
            </Button>
          </div>
        ) : modules.length === 0 ? (
          <div className="program-sections__empty">
            <Document size={30} />

            <strong>No training modules available</strong>

            <p>
              Create a training module before adding learning sections.
            </p>
          </div>
        ) : (
          <>
            {selectedModule && (
              <div className="program-sections__module-summary">
                <div>
                  <span className="program-sections__module-category">
                    TRAINING MODULE
                  </span>

                  <h3>{selectedModule.title}</h3>

                  <p>
                    {selectedModule.id} · {moduleSections.length} sections
                  </p>
                </div>

                <Tag
                  type={
                    selectedModule.status === 'Published'
                      ? 'green'
                      : moduleSections.length > 0
                        ? 'blue'
                        : 'red'
                  }
                >
                  {selectedModule.status === 'Published'
                    ? 'Published'
                    : moduleSections.length > 0
                      ? 'Sections available'
                      : 'No sections'}
                </Tag>
              </div>
            )}

            {isModuleEditable && sectionsMissingPdf > 0 && (
              <div className="program-sections__notice" role="status">
                <span />

                <p>
                  {sectionsMissingPdf === 1
                    ? '1 section still needs its PDF.'
                    : `${sectionsMissingPdf} sections still need their PDF.`}{' '}
                  Every section needs its own PDF (up to {SECTION_PDF_MAX_MB} MB)
                  before this module can be published. Mentees read it one section
                  at a time.
                </p>
              </div>
            )}

            {selectedModule?.status === 'Published' && (
              <div className="program-sections__notice" role="status">
                <span />

                <p>
                  This training module is published. Unpublish it before
                  creating, editing, deleting or reordering its sections.
                </p>
              </div>
            )}

            <div className="program-sections__table-header">
              <div>
                <h3>Learning sequence</h3>

                <p>
                  Use the arrow controls to arrange sections in the intended
                  teaching order.
                </p>
              </div>

              <span>{moduleSections.length} sections</span>
            </div>

            <div className="program-sections__table-container">
              <Table size="lg" useZebraStyles={false}>
                <TableHead>
                  <TableRow>
                    <TableHeader>Order</TableHeader>
                    <TableHeader>Section title</TableHeader>
                    <TableHeader>Description</TableHeader>
                    <TableHeader>Section PDF</TableHeader>
                    <TableHeader>Last updated</TableHeader>
                    <TableHeader>Reorder</TableHeader>
                    <TableHeader>Actions</TableHeader>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {moduleSections.map((section, index) => (
                    <TableRow key={section.id}>
                      <TableCell>
                        <span className="program-sections__sequence">
                          {String(section.displayOrder).padStart(2, '0')}
                        </span>
                      </TableCell>

                      <TableCell>
                        <div className="program-sections__section-title">
                          {section.title}
                        </div>
                      </TableCell>

                      <TableCell>
                        <span className="program-sections__section-description">
                          {section.description ||
                            'No description provided'}
                        </span>
                      </TableCell>

                      <TableCell>
                        {section.pdf ? (
                          <span className="program-sections__pdf">
                            <DocumentPdf size={16} aria-hidden="true" />
                            <span>
                              <span className="program-sections__pdf-name">
                                {section.pdf.fileName}
                              </span>
                              {section.pdf.fileSize ? (
                                <span className="program-sections__pdf-size">
                                  {formatSize(section.pdf.fileSize)}
                                </span>
                              ) : null}
                            </span>
                          </span>
                        ) : (
                          <Tag type="red" size="sm">
                            No PDF
                          </Tag>
                        )}
                      </TableCell>

                      <TableCell>
                        {formatDate(section.updatedAt)}
                      </TableCell>

                      <TableCell>
                        <div className="program-sections__reorder">
                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={ArrowUp}
                            iconDescription="Move section up"
                            disabled={
                              index === 0 ||
                              isSaving ||
                              !isModuleEditable
                            }
                            onClick={() =>
                              handleMoveSection(section.id, 'up')
                            }
                          />

                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={ArrowDown}
                            iconDescription="Move section down"
                            disabled={
                              index === moduleSections.length - 1 ||
                              isSaving ||
                              !isModuleEditable
                            }
                            onClick={() =>
                              handleMoveSection(section.id, 'down')
                            }
                          />
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="program-sections__actions">
                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={Upload}
                            iconDescription={
                              pdfBusyId === section.id
                                ? 'Uploading the PDF...'
                                : section.pdf
                                  ? `Replace the PDF for ${section.title}`
                                  : `Upload a PDF for ${section.title}`
                            }
                            disabled={
                              isSaving ||
                              !isModuleEditable ||
                              Boolean(pdfBusyId)
                            }
                            onClick={() => choosePdf(section)}
                          />

                          {section.pdf && (
                            <Button
                              kind="ghost"
                              size="sm"
                              hasIconOnly
                              renderIcon={Close}
                              iconDescription={`Remove the PDF from ${section.title}`}
                              disabled={
                                isSaving ||
                                !isModuleEditable ||
                                Boolean(pdfBusyId)
                              }
                              onClick={() => {
                                setActionError(null)
                                setSectionPdfToRemove(section)
                              }}
                            />
                          )}

                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={Edit}
                            iconDescription="Edit section"
                            disabled={
                              isSaving || !isModuleEditable
                            }
                            onClick={() => openEditModal(section)}
                          />

                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={TrashCan}
                            iconDescription="Delete section"
                            disabled={
                              isSaving || !isModuleEditable
                            }
                            onClick={() => {
                              setActionError(null)
                              setSectionToDelete(section)
                            }}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}

                  {moduleSections.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7}>
                        <div className="program-sections__empty">
                          <Document size={30} />

                          <strong>No sections created yet</strong>

                          <p>
                            Start organizing this module by adding its first
                            learning section.
                          </p>

                          <Button
                            size="sm"
                            renderIcon={Add}
                            onClick={openCreateModal}
                            disabled={!isModuleEditable || isSaving}
                          >
                            Add first section
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      <Modal
        open={isModalOpen}
        modalHeading={
          editingSection ? 'Edit module section' : 'Create module section'
        }
        primaryButtonText={
          isSaving
            ? 'Saving...'
            : editingSection
              ? 'Save changes'
              : 'Create section'
        }
        secondaryButtonText="Cancel"
        primaryButtonDisabled={!sectionTitle.trim() || isSaving}
        onRequestClose={closeModal}
        onRequestSubmit={handleSaveSection}
      >
        <div className="program-sections__form">
          <p>
            Add the section information for{' '}
            <strong>{selectedModule?.title}</strong>.
          </p>

          <TextInput
            id="section-title"
            labelText="Section title"
            placeholder="Enter the section title"
            value={sectionTitle}
            disabled={isSaving}
            onChange={(event) =>
              setSectionTitle(event.target.value)
            }
          />

          <TextArea
            id="section-description"
            labelText="Section description"
            placeholder="Describe the learning content covered in this section"
            rows={4}
            value={sectionDescription}
            disabled={isSaving}
            onChange={(event) =>
              setSectionDescription(event.target.value)
            }
          />
        </div>

        {actionError && (
          <p role="alert">{actionError}</p>
        )}
      </Modal>

      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) =>
          void handlePdfChosen(event.target.files?.[0])
        }
      />

      <Modal
        open={Boolean(sectionPdfToRemove)}
        danger
        modalHeading="Remove section PDF"
        primaryButtonText={pdfBusyId ? 'Removing...' : 'Remove PDF'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={Boolean(pdfBusyId)}
        onRequestClose={() => {
          if (!pdfBusyId) setSectionPdfToRemove(null)
        }}
        onRequestSubmit={() => void handleRemovePdf()}
      >
        <p>
          Remove <strong>{sectionPdfToRemove?.pdf?.fileName}</strong> from{' '}
          <strong>{sectionPdfToRemove?.title}</strong>?
        </p>

        <p>
          The module cannot be published until this section has a PDF again.
        </p>
      </Modal>

      <Modal
        open={Boolean(sectionToDelete)}
        danger
        modalHeading="Delete section"
        primaryButtonText={isSaving ? 'Deleting...' : 'Delete section'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={isSaving}
        onRequestClose={() => {
          if (!isSaving) setSectionToDelete(null)
        }}
        onRequestSubmit={handleDeleteSection}
      >
        <p>
          Are you sure you want to delete{' '}
          <strong>{sectionToDelete?.title}</strong>?
        </p>

        <p>
          This action will permanently delete the selected section.
        </p>
      </Modal>
    </div>
  )
}

export default ModuleSectionsPage